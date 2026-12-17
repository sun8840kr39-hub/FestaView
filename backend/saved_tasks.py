"""Account-owned saved analysis/context tasks. Never accept an owner from the client."""
import hashlib
import json
from flask import jsonify, request


def validate_task(value):
    if not isinstance(value, dict):
        raise ValueError("과제 형식을 확인해 주세요")
    kind, scope, key = (value.get(k) for k in ("kind", "scope", "key"))
    if kind not in ("analysis", "context") or not isinstance(scope, str) or not scope or len(scope) > 100 or not isinstance(key, str) or not key or len(key) > 1000:
        raise ValueError("과제 항목을 확인해 주세요")
    payload = value.get("payload") if kind == "context" else None
    if kind == "context" and (not isinstance(payload, dict) or payload.get("id") != key or not isinstance(payload.get("scope"), dict)):
        raise ValueError("시기·환경 과제의 근거 조건을 확인해 주세요")
    task = dict(kind=kind, scope=scope, key=key, payload=payload)
    encoded = json.dumps(task, ensure_ascii=False)
    if len(encoded.encode("utf-8")) > 20000:
        raise ValueError("과제 내용이 너무 깁니다")
    identity = json.dumps([kind, scope, key], ensure_ascii=False)
    return hashlib.sha256(identity.encode()).hexdigest(), encoded


def register_saved_tasks(app, login_required, get_cursor, bad):
    def rows(cur, owner):
        cur.execute("SELECT task_json FROM user_saved_tasks WHERE user_id=%s ORDER BY task_hash", (owner,))
        return [json.loads(row["task_json"]) for row in cur.fetchall()]

    @app.get("/api/saved-tasks")
    @login_required
    def list_saved_tasks(auth_user_id):
        with get_cursor() as cur:
            data = rows(cur, auth_user_id)
        return jsonify(ok=True, data=data)

    @app.route("/api/saved-tasks", methods=["PUT", "DELETE"])
    @login_required
    def change_saved_task(auth_user_id):
        try:
            digest, encoded = validate_task(request.get_json(silent=True))
        except ValueError as error:
            return bad(str(error))
        with get_cursor(commit=True) as cur:
            if request.method == "PUT":
                cur.execute("INSERT INTO user_saved_tasks (user_id,task_hash,task_json) VALUES (%s,%s,%s) ON DUPLICATE KEY UPDATE task_json=VALUES(task_json)", (auth_user_id, digest, encoded))
            else:
                cur.execute("DELETE FROM user_saved_tasks WHERE user_id=%s AND task_hash=%s", (auth_user_id, digest))
        return jsonify(ok=True)

    @app.post("/api/saved-tasks/import")
    @login_required
    def import_saved_tasks(auth_user_id):
        body = request.get_json(silent=True)
        if not isinstance(body, dict) or not isinstance(body.get("source"), str) or not 1 <= len(body["source"]) <= 200 or not isinstance(body.get("tasks"), list) or len(body["tasks"]) > 1000:
            return bad("가져올 과제 형식을 확인해 주세요")
        try:
            tasks = [validate_task(value) for value in body["tasks"]]
        except ValueError as error:
            return bad(str(error))
        source = hashlib.sha256(body["source"].encode()).hexdigest()
        with get_cursor(commit=True) as cur:
            cur.execute("INSERT IGNORE INTO user_saved_task_imports (user_id,source_hash) VALUES (%s,%s)", (auth_user_id, source))
            if cur.rowcount:
                for digest, encoded in tasks:
                    cur.execute("INSERT IGNORE INTO user_saved_tasks (user_id,task_hash,task_json) VALUES (%s,%s,%s)", (auth_user_id, digest, encoded))
        return jsonify(ok=True)
