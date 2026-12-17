import json
import sqlite3
import sys
import unittest
from contextlib import contextmanager
from functools import wraps
from pathlib import Path
from flask import Flask, jsonify, request
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from saved_tasks import register_saved_tasks

class SavedTaskTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.row_factory = sqlite3.Row
        self.db.executescript("CREATE TABLE user_saved_tasks(user_id TEXT,task_hash TEXT,task_json TEXT,PRIMARY KEY(user_id,task_hash)); CREATE TABLE user_saved_task_imports(user_id TEXT,source_hash TEXT,PRIMARY KEY(user_id,source_hash));")
        db = self.db
        class Cursor:
            def execute(self, sql, args):
                sql = sql.replace("INSERT IGNORE", "INSERT OR IGNORE").replace("%s", "?")
                sql = sql.replace("ON DUPLICATE KEY UPDATE task_json=VALUES(task_json)", "ON CONFLICT(user_id,task_hash) DO UPDATE SET task_json=excluded.task_json")
                self.cursor = db.execute(sql, args)
                self.rowcount = self.cursor.rowcount
            def fetchall(self): return [dict(row) for row in self.cursor.fetchall()]
        @contextmanager
        def cursor(**kwargs):
            try:
                yield Cursor()
                if kwargs.get("commit"): db.commit()
            except Exception:
                db.rollback()
                raise
        def auth(view):
            @wraps(view)
            def wrapped():
                owner = request.headers.get("Authorization")
                if owner not in ("A", "B"): return jsonify(ok=False), 401
                return view(auth_user_id=owner)
            return wrapped
        app = Flask(__name__)
        register_saved_tasks(app, auth, cursor, lambda msg: (jsonify(ok=False,error=msg),400))
        self.client = app.test_client()
        self.other_device = app.test_client()
        self.task = dict(kind="analysis", scope="FST_A", key="주차|혼잡")
    def tearDown(self): self.db.close()
    def call(self, method, payload=None, owner="A", path="/api/saved-tasks", client=None):
        return (client or self.client).open(path, method=method, headers={"Authorization": owner}, json=payload)
    def tasks(self, owner="A", client=None): return self.call("GET", owner=owner, client=client).get_json()["data"]
    def test_separate_device_and_account(self):
        self.assertEqual(self.call("PUT", self.task).status_code,200)
        self.assertEqual(self.tasks(client=self.other_device)[0]["key"], self.task["key"])
        self.assertEqual(self.tasks("B"),[])
        self.call("DELETE",self.task,owner="B")
        self.assertEqual(len(self.tasks()),1)
        self.call("DELETE",self.task,client=self.other_device)
        self.assertEqual(self.tasks(),[])
    def test_owner_cannot_be_spoofed_and_duplicate_is_idempotent(self):
        task={**self.task,"user_id":"B"}
        self.call("PUT",task); self.call("PUT",task)
        self.assertEqual(len(self.tasks()),1)
        self.assertEqual(self.tasks("B"),[])
    def test_no_login(self):
        for method in ("GET","PUT","DELETE"):
            self.assertEqual(self.call(method,self.task,owner="").status_code,401)
    def test_invalid_input(self):
        for task in (None, [], {}, {**self.task,"key":1}, {**self.task,"kind":"invalid"}, {**self.task,"key":"x"*1001}):
            self.assertEqual(self.call("PUT",task).status_code,400)
        self.assertEqual(self.tasks(),[])
    def test_context_task_roundtrip(self):
        payload={"id":"month-5","scope":{"kind":"month","value":"5"},"title":"5월 검토"}
        task=dict(kind="context",scope="global",key=payload["id"],payload=payload)
        self.assertEqual(self.call("PUT",task).status_code,200)
        self.assertEqual(self.tasks(client=self.other_device)[0]["payload"],payload)
    def test_import_does_not_resurrect_deleted_tasks(self):
        body=dict(source="device-one",tasks=[self.task])
        self.assertEqual(self.call("POST",body,path="/api/saved-tasks/import").status_code,200)
        self.call("DELETE",self.task)
        self.call("POST",body,path="/api/saved-tasks/import")
        self.assertEqual(self.tasks(),[])
        self.call("POST",body,owner="B",path="/api/saved-tasks/import")
        self.assertEqual(len(self.tasks("B")),1)
    def test_invalid_import_is_atomic(self):
        body=dict(source="device-one",tasks=[self.task,{}])
        self.assertEqual(self.call("POST",body,path="/api/saved-tasks/import").status_code,400)
        self.assertEqual(self.tasks(),[])
    def test_failed_write_never_returns_success(self):
        self.db.execute("DROP TABLE user_saved_tasks")
        self.assertEqual(self.call("PUT",self.task).status_code,500)

if __name__ == "__main__": unittest.main()
