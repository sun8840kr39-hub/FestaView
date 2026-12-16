"""Enterprise 작업실 협업 Blueprint (조직·팀원 · 프로젝트 권한 · 초안 검토 · 변경 이력·버전 복원).

박시윤님 작업(app.py 기존 API / 공용 DB 스키마)과 충돌하지 않도록 별도 모듈로 분리했다.

기능:
  1) 조직·팀원:
     - POST   /api/orgs
     - GET    /api/orgs
     - GET    /api/orgs/<org_id>/members
     - POST   /api/orgs/<org_id>/invitations
     - POST   /api/orgs/invitations/<invite_id>/accept
     - DELETE /api/orgs/<org_id>/members/<user_id>
  2) 프로젝트 참여 권한 (API 레벨 강제):
     - GET    /api/projects/<project_id>/members
     - PUT    /api/projects/<project_id>/members/<user_id>
     - DELETE /api/projects/<project_id>/members/<user_id>
     - 헬퍼 export: get_project_role / require_project_read / require_project_write / require_project_admin
  3) 초안 검토:
     - PATCH  /api/projects/<project_id>/actions/<action_id>/review-status
     - GET    /api/projects/<project_id>/actions/<action_id>/comments
     - POST   /api/projects/<project_id>/actions/<action_id>/comments
  4) 변경 이력 & 버전 복원:
     - GET    /api/projects/<project_id>/history
     - GET    /api/projects/<project_id>/actions/<action_id>/versions
     - POST   /api/projects/<project_id>/actions/<action_id>/versions
     - POST   /api/projects/<project_id>/actions/<action_id>/versions/<version_id>/restore
"""
from datetime import datetime, timezone

from flask import Blueprint, jsonify, request

ALLOWED_ROLES = ("admin", "editor", "viewer")
ROLE_LABELS = {"admin": "관리자", "editor": "편집자", "viewer": "열람자"}
COLLAB_REVIEW_STATUSES = ("작성 중", "검토 요청", "보완 요청", "승인")


def _bad(msg, status=400):
    return jsonify({"ok": False, "error": msg}), status


def _now_str():
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def get_project_role(cur, project_id: str, user_id: str):
    """프로젝트에서 사용자의 역할을 반환한다 ('admin'|'editor'|'viewer'|None).
    프로젝트 소유자(projects.user_id)는 항상 'admin' 권한을 가진다."""
    cur.execute(
        "SELECT project_id, user_id, title FROM projects WHERE project_id = %s",
        (project_id,),
    )
    project = cur.fetchone()
    if not project:
        return None, None
    if project["user_id"] == user_id:
        return project, "admin"

    cur.execute(
        "SELECT role FROM project_members WHERE project_id = %s AND user_id = %s",
        (project_id, user_id),
    )
    row = cur.fetchone()
    return project, (row["role"] if row else None)


def require_project_read(cur, project_id: str, user_id: str):
    """조회 권한(admin|editor|viewer) 검사. 실패 시 (None, None, error_response) 반환."""
    project, role = get_project_role(cur, project_id, user_id)
    if project is None:
        return None, None, _bad("프로젝트를 찾을 수 없습니다.", 404)
    if role is None:
        return None, None, _bad("이 프로젝트에 접근 권한이 없습니다.", 403)
    return project, role, None


def require_project_write(cur, project_id: str, user_id: str):
    """수정·삭제 권한(admin|editor) 검사. 열람자(viewer)는 403 차단."""
    project, role, err = require_project_read(cur, project_id, user_id)
    if err:
        return None, None, err
    if role == "viewer":
        return None, None, _bad("열람자(viewer)는 수정 권한이 없습니다.", 403)
    return project, role, None


def require_project_admin(cur, project_id: str, user_id: str):
    """관리자 권한(admin) 검사."""
    project, role, err = require_project_read(cur, project_id, user_id)
    if err:
        return None, None, err
    if role != "admin":
        return None, None, _bad("관리자(admin) 권한이 필요합니다.", 403)
    return project, role, None


def record_project_history(cur, next_id, project_id: str, actor_id: str,
                           target_type: str, target_id, action_type: str, summary: str):
    """프로젝트 변경 이력(project_history)을 기록한다."""
    history_id = next_id(cur, "project_history", "history_id", "HIS_", 4)
    cur.execute(
        """INSERT INTO project_history (history_id, project_id, actor_id, target_type, target_id, action_type, summary)
           VALUES (%s, %s, %s, %s, %s, %s, %s)""",
        (history_id, project_id, actor_id, target_type, target_id, action_type, summary[:255]),
    )
    return history_id


def snapshot_action_version(cur, next_id, project_id: str, action_id: str,
                            actor_id: str, reason: str = "regenerate_backup"):
    """현재 actions 레코드의 초안을 action_versions 테이블에 스냅샷 보관한다."""
    cur.execute(
        """SELECT action_id, project_id, action_title, ai_draft, edited_draft
           FROM actions WHERE action_id = %s AND project_id = %s""",
        (action_id, project_id),
    )
    action = cur.fetchone()
    if not action:
        return None

    cur.execute(
        "SELECT COALESCE(MAX(version_no), 0) AS max_ver FROM action_versions WHERE action_id = %s",
        (action_id,),
    )
    max_ver = int((cur.fetchone() or {}).get("max_ver") or 0)
    version_no = max_ver + 1
    version_id = next_id(cur, "action_versions", "version_id", "VER_", 4)
    cur.execute(
        """INSERT INTO action_versions
           (version_id, action_id, project_id, version_no, action_title, ai_draft, edited_draft, created_by, reason)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)""",
        (
            version_id,
            action_id,
            project_id,
            version_no,
            action.get("action_title"),
            action.get("ai_draft"),
            action.get("edited_draft"),
            actor_id,
            reason[:100],
        ),
    )
    return {"version_id": version_id, "version_no": version_no, "reason": reason}


def register_collaboration(app, get_cursor, login_required, next_id, fmt_dt):
    """Enterprise 작업실 협업 Blueprint를 Flask 앱에 등록한다."""
    bp = Blueprint("collaboration", __name__)

    # =========================================================================
    # 1. 조직 · 팀원 (Organizations & Members)
    # =========================================================================
    @bp.post("/api/orgs")
    @login_required
    def create_org(auth_user_id):
        body = request.get_json(silent=True) or {}
        name = (body.get("name") or "").strip()
        if not name:
            return _bad("조직명(name)을 입력해 주세요.")
        if len(name) > 120:
            return _bad("조직명은 120자 이하로 입력해 주세요.")

        with get_cursor(commit=True) as cur:
            cur.execute("SELECT user_id, email, name FROM users WHERE user_id = %s", (auth_user_id,))
            owner = cur.fetchone()
            if not owner:
                return _bad("사용자 정보를 찾을 수 없습니다.", 404)

            org_id = next_id(cur, "organizations", "org_id", "ORG_", 4)
            cur.execute(
                "INSERT INTO organizations (org_id, name, owner_id) VALUES (%s, %s, %s)",
                (org_id, name, auth_user_id),
            )
            member_id = next_id(cur, "organization_members", "member_id", "OM_", 4)
            cur.execute(
                """INSERT INTO organization_members
                   (member_id, org_id, user_id, invite_email, role, status, invited_by, accepted_at)
                   VALUES (%s, %s, %s, %s, 'admin', 'active', %s, %s)""",
                (member_id, org_id, auth_user_id, owner["email"], auth_user_id, _now_str()),
            )
        return jsonify({
            "ok": True,
            "data": {
                "org_id": org_id,
                "name": name,
                "owner_id": auth_user_id,
                "my_role": "admin",
                "my_role_label": ROLE_LABELS["admin"],
            },
        }), 201

    @bp.get("/api/orgs")
    @login_required
    def list_orgs(auth_user_id):
        with get_cursor() as cur:
            cur.execute("SELECT email FROM users WHERE user_id = %s", (auth_user_id,))
            me = cur.fetchone()
            my_email = (me or {}).get("email", "")
            cur.execute(
                """SELECT o.org_id, o.name, o.owner_id, o.created_at,
                          m.member_id, m.role AS my_role, m.status AS member_status
                   FROM organizations o
                   JOIN organization_members m ON m.org_id = o.org_id
                   WHERE m.user_id = %s OR m.invite_email = %s
                   ORDER BY o.created_at DESC, o.org_id""",
                (auth_user_id, my_email),
            )
            rows = fmt_dt(cur.fetchall(), "created_at")
        for r in rows:
            r["my_role_label"] = ROLE_LABELS.get(r.get("my_role"), r.get("my_role"))
        return jsonify({"ok": True, "count": len(rows), "data": rows})

    @bp.get("/api/orgs/<org_id>/members")
    @login_required
    def list_org_members(org_id, auth_user_id):
        with get_cursor() as cur:
            cur.execute("SELECT email FROM users WHERE user_id = %s", (auth_user_id,))
            my_email = ((cur.fetchone() or {}).get("email")) or ""
            cur.execute(
                """SELECT role, status FROM organization_members
                   WHERE org_id = %s AND (user_id = %s OR invite_email = %s)""",
                (org_id, auth_user_id, my_email),
            )
            if not cur.fetchone():
                return _bad("조직에 소속된 팀원만 조회할 수 있습니다.", 403)

            cur.execute(
                """SELECT m.member_id, m.org_id, m.user_id, m.invite_email, m.role, m.status,
                          m.invited_by, m.created_at, m.accepted_at,
                          u.name AS user_name
                   FROM organization_members m
                   LEFT JOIN users u ON u.user_id = m.user_id
                   WHERE m.org_id = %s
                   ORDER BY (m.status = 'active') DESC, m.created_at ASC""",
                (org_id,),
            )
            rows = fmt_dt(cur.fetchall(), "created_at", "accepted_at")
        for r in rows:
            r["role_label"] = ROLE_LABELS.get(r.get("role"), r.get("role"))
        return jsonify({"ok": True, "org_id": org_id, "count": len(rows), "data": rows})

    @bp.post("/api/orgs/<org_id>/invitations")
    @login_required
    def invite_org_member(org_id, auth_user_id):
        body = request.get_json(silent=True) or {}
        email = (body.get("email") or "").strip().lower()
        role = (body.get("role") or "viewer").strip().lower()
        if not email or "@" not in email:
            return _bad("올바른 초대 이메일(email)을 입력해 주세요.")
        if role not in ALLOWED_ROLES:
            return _bad("role은 admin, editor, viewer 중 하나여야 합니다.")

        with get_cursor(commit=True) as cur:
            cur.execute(
                """SELECT role, status FROM organization_members
                   WHERE org_id = %s AND user_id = %s AND status = 'active'""",
                (org_id, auth_user_id),
            )
            me = cur.fetchone()
            if not me or me["role"] != "admin":
                return _bad("조직 관리자(admin)만 팀원을 초대할 수 있습니다.", 403)

            cur.execute(
                "SELECT member_id, status FROM organization_members WHERE org_id = %s AND invite_email = %s",
                (org_id, email),
            )
            existing = cur.fetchone()
            if existing:
                return _bad("이미 조직에 소속되었거나 초대 중인 이메일입니다.", 409)

            cur.execute("SELECT user_id FROM users WHERE LOWER(email) = %s", (email,))
            target = cur.fetchone()
            target_uid = target["user_id"] if target else None

            invite_id = next_id(cur, "organization_members", "member_id", "OM_", 4)
            cur.execute(
                """INSERT INTO organization_members
                   (member_id, org_id, user_id, invite_email, role, status, invited_by)
                   VALUES (%s, %s, %s, %s, %s, 'invited', %s)""",
                (invite_id, org_id, target_uid, email, role, auth_user_id),
            )
        return jsonify({
            "ok": True,
            "data": {
                "invite_id": invite_id,
                "org_id": org_id,
                "email": email,
                "user_id": target_uid,
                "role": role,
                "role_label": ROLE_LABELS[role],
                "status": "invited",
            },
        }), 201

    @bp.post("/api/orgs/invitations/<invite_id>/accept")
    @login_required
    def accept_org_invitation(invite_id, auth_user_id):
        with get_cursor(commit=True) as cur:
            cur.execute("SELECT user_id, email FROM users WHERE user_id = %s", (auth_user_id,))
            me = cur.fetchone()
            if not me:
                return _bad("사용자 정보를 찾을 수 없습니다.", 404)

            cur.execute(
                """SELECT member_id, org_id, user_id, invite_email, role, status
                   FROM organization_members WHERE member_id = %s""",
                (invite_id,),
            )
            inv = cur.fetchone()
            if not inv:
                return _bad("초대 정보를 찾을 수 없습니다.", 404)
            if inv["user_id"] != auth_user_id and inv["invite_email"].lower() != (me["email"] or "").lower():
                return _bad("본인에게 온 초대만 수락할 수 있습니다.", 403)
            if inv["status"] == "active":
                return jsonify({"ok": True, "already_active": True, "org_id": inv["org_id"], "role": inv["role"]})

            now_s = _now_str()
            cur.execute(
                """UPDATE organization_members
                   SET user_id = %s, status = 'active', accepted_at = %s
                   WHERE member_id = %s""",
                (auth_user_id, now_s, invite_id),
            )
        return jsonify({
            "ok": True,
            "data": {
                "invite_id": invite_id,
                "org_id": inv["org_id"],
                "user_id": auth_user_id,
                "role": inv["role"],
                "role_label": ROLE_LABELS.get(inv["role"], inv["role"]),
                "status": "active",
                "accepted_at": now_s,
            },
        })

    @bp.delete("/api/orgs/<org_id>/members/<target_user_id>")
    @login_required
    def remove_org_member(org_id, target_user_id, auth_user_id):
        with get_cursor(commit=True) as cur:
            cur.execute(
                """SELECT role FROM organization_members
                   WHERE org_id = %s AND user_id = %s AND status = 'active'""",
                (org_id, auth_user_id),
            )
            me = cur.fetchone()
            if not me or me["role"] != "admin":
                return _bad("조직 관리자(admin)만 팀원을 제거할 수 있습니다.", 403)

            cur.execute(
                """SELECT member_id, role FROM organization_members
                   WHERE org_id = %s AND (user_id = %s OR member_id = %s)""",
                (org_id, target_user_id, target_user_id),
            )
            target = cur.fetchone()
            if not target:
                return _bad("제거할 팀원을 찾을 수 없습니다.", 404)

            if target["role"] == "admin":
                cur.execute(
                    """SELECT COUNT(*) AS cnt FROM organization_members
                       WHERE org_id = %s AND role = 'admin' AND status = 'active'""",
                    (org_id,),
                )
                if int((cur.fetchone() or {}).get("cnt") or 0) <= 1:
                    return _bad("조직의 마지막 관리자는 제거할 수 없습니다.", 400)

            cur.execute("DELETE FROM organization_members WHERE member_id = %s", (target["member_id"],))
        return jsonify({"ok": True, "deleted": True, "org_id": org_id, "member_id": target["member_id"]})

    # =========================================================================
    # 2. 프로젝트 참여 권한 (Project Members & Role Enforcement)
    # =========================================================================
    @bp.get("/api/projects/<project_id>/members")
    @login_required
    def list_project_members(project_id, auth_user_id):
        with get_cursor() as cur:
            project, my_role, err = require_project_read(cur, project_id, auth_user_id)
            if err:
                return err

            cur.execute("SELECT user_id, name, email FROM users WHERE user_id = %s", (project["user_id"],))
            owner = cur.fetchone()
            cur.execute(
                """SELECT pm.pm_id, pm.project_id, pm.user_id, pm.role, pm.added_by, pm.created_at, pm.updated_at,
                          u.name AS user_name, u.email
                   FROM project_members pm
                   LEFT JOIN users u ON u.user_id = pm.user_id
                   WHERE pm.project_id = %s
                   ORDER BY pm.created_at ASC""",
                (project_id,),
            )
            rows = fmt_dt(cur.fetchall(), "created_at", "updated_at")

        members = []
        if owner:
            members.append({
                "user_id": owner["user_id"],
                "user_name": owner["name"],
                "email": owner["email"],
                "role": "admin",
                "role_label": ROLE_LABELS["admin"],
                "is_owner": True,
            })
        for r in rows:
            if owner and r["user_id"] == owner["user_id"]:
                continue
            r["role_label"] = ROLE_LABELS.get(r["role"], r["role"])
            r["is_owner"] = False
            members.append(r)

        return jsonify({
            "ok": True,
            "project_id": project_id,
            "my_role": my_role,
            "my_role_label": ROLE_LABELS.get(my_role, my_role),
            "count": len(members),
            "data": members,
        })

    @bp.put("/api/projects/<project_id>/members/<target_user_id>")
    @login_required
    def upsert_project_member(project_id, target_user_id, auth_user_id):
        body = request.get_json(silent=True) or {}
        role = (body.get("role") or "").strip().lower()
        if role not in ALLOWED_ROLES:
            return _bad("role은 admin, editor, viewer 중 하나여야 합니다.")

        with get_cursor(commit=True) as cur:
            project, _, err = require_project_admin(cur, project_id, auth_user_id)
            if err:
                return err
            if target_user_id == project["user_id"] and role != "admin":
                return _bad("프로젝트 소유자의 관리자 권한은 변경할 수 없습니다.", 400)

            cur.execute("SELECT user_id, name FROM users WHERE user_id = %s", (target_user_id,))
            target = cur.fetchone()
            if not target:
                return _bad("대상 사용자를 찾을 수 없습니다.", 404)

            cur.execute(
                "SELECT pm_id FROM project_members WHERE project_id = %s AND user_id = %s",
                (project_id, target_user_id),
            )
            existing = cur.fetchone()
            if existing:
                cur.execute(
                    "UPDATE project_members SET role = %s, added_by = %s WHERE pm_id = %s",
                    (role, auth_user_id, existing["pm_id"]),
                )
                pm_id = existing["pm_id"]
            else:
                pm_id = next_id(cur, "project_members", "pm_id", "PM_", 4)
                cur.execute(
                    """INSERT INTO project_members (pm_id, project_id, user_id, role, added_by)
                       VALUES (%s, %s, %s, %s, %s)""",
                    (pm_id, project_id, target_user_id, role, auth_user_id),
                )

            record_project_history(
                cur, next_id, project_id, auth_user_id,
                "member", target_user_id, "role_change",
                f"{target['name']}님 권한을 {ROLE_LABELS[role]}({role})로 설정",
            )
        return jsonify({
            "ok": True,
            "data": {
                "pm_id": pm_id,
                "project_id": project_id,
                "user_id": target_user_id,
                "role": role,
                "role_label": ROLE_LABELS[role],
            },
        })

    @bp.delete("/api/projects/<project_id>/members/<target_user_id>")
    @login_required
    def remove_project_member(project_id, target_user_id, auth_user_id):
        with get_cursor(commit=True) as cur:
            project, _, err = require_project_admin(cur, project_id, auth_user_id)
            if err:
                return err
            if target_user_id == project["user_id"]:
                return _bad("프로젝트 소유자는 제거할 수 없습니다.", 400)

            cur.execute(
                "DELETE FROM project_members WHERE project_id = %s AND user_id = %s",
                (project_id, target_user_id),
            )
            if cur.rowcount == 0:
                return _bad("프로젝트 참여자를 찾을 수 없습니다.", 404)

            record_project_history(
                cur, next_id, project_id, auth_user_id,
                "member", target_user_id, "delete",
                f"사용자({target_user_id}) 프로젝트 참여 해제",
            )
        return jsonify({"ok": True, "deleted": True, "project_id": project_id, "user_id": target_user_id})

    # =========================================================================
    # 3. 초안 검토 (Draft Review Status & Comments)
    # =========================================================================
    @bp.patch("/api/projects/<project_id>/actions/<action_id>/review-status")
    @login_required
    def update_action_review_status(project_id, action_id, auth_user_id):
        body = request.get_json(silent=True) or {}
        status = (body.get("status") or "").strip()
        if status not in COLLAB_REVIEW_STATUSES:
            return _bad("status는 '작성 중', '검토 요청', '보완 요청', '승인' 중 하나여야 합니다.")

        with get_cursor(commit=True) as cur:
            _, role, err = require_project_write(cur, project_id, auth_user_id)
            if err:
                return err
            if status == "승인" and role != "admin":
                return _bad("초안 최종 승인은 관리자(admin)만 가능합니다.", 403)

            cur.execute(
                """SELECT action_id, action_title, review_status, requested_by, requested_at, approved_by, approved_at
                   FROM actions WHERE action_id = %s AND project_id = %s""",
                (action_id, project_id),
            )
            action = cur.fetchone()
            if not action:
                return _bad("개선과제(초안)를 찾을 수 없습니다.", 404)

            now_s = _now_str()
            req_by = action.get("requested_by")
            req_at = action.get("requested_at")
            app_by = action.get("approved_by")
            app_at = action.get("approved_at")

            if status == "검토 요청":
                req_by, req_at = auth_user_id, now_s
                app_by, app_at = None, None
            elif status == "승인":
                app_by, app_at = auth_user_id, now_s
            elif status in ("작성 중", "보완 요청"):
                app_by, app_at = None, None

            cur.execute(
                """UPDATE actions
                   SET review_status = %s, requested_by = %s, requested_at = %s,
                       approved_by = %s, approved_at = %s
                   WHERE action_id = %s AND project_id = %s""",
                (status, req_by, req_at, app_by, app_at, action_id, project_id),
            )
            record_project_history(
                cur, next_id, project_id, auth_user_id,
                "review", action_id, "status_change",
                f"초안({action.get('action_title') or action_id}) 검토 상태를 '{status}'(으)로 변경",
            )
        return jsonify({
            "ok": True,
            "data": {
                "action_id": action_id,
                "project_id": project_id,
                "status": status,
                "requested_by": req_by,
                "requested_at": str(req_at) if req_at else None,
                "approved_by": app_by,
                "approved_at": str(app_at) if app_at else None,
            },
        })

    @bp.get("/api/projects/<project_id>/actions/<action_id>/comments")
    @login_required
    def list_action_comments(project_id, action_id, auth_user_id):
        with get_cursor() as cur:
            _, _, err = require_project_read(cur, project_id, auth_user_id)
            if err:
                return err
            cur.execute(
                """SELECT c.comment_id, c.action_id, c.project_id, c.author_id,
                          u.name AS author_name, c.content, c.created_at
                   FROM action_review_comments c
                   LEFT JOIN users u ON u.user_id = c.author_id
                   WHERE c.project_id = %s AND c.action_id = %s
                   ORDER BY c.created_at ASC, c.comment_id ASC""",
                (project_id, action_id),
            )
            rows = fmt_dt(cur.fetchall(), "created_at")
        return jsonify({"ok": True, "action_id": action_id, "count": len(rows), "data": rows})

    @bp.post("/api/projects/<project_id>/actions/<action_id>/comments")
    @login_required
    def add_action_comment(project_id, action_id, auth_user_id):
        body = request.get_json(silent=True) or {}
        content = (body.get("content") or "").strip()
        if not content:
            return _bad("검토 의견(content)을 입력해 주세요.")

        with get_cursor(commit=True) as cur:
            _, _, err = require_project_write(cur, project_id, auth_user_id)
            if err:
                return err
            cur.execute(
                "SELECT action_id FROM actions WHERE action_id = %s AND project_id = %s",
                (action_id, project_id),
            )
            if not cur.fetchone():
                return _bad("개선과제(초안)를 찾을 수 없습니다.", 404)

            comment_id = next_id(cur, "action_review_comments", "comment_id", "CMT_", 4)
            cur.execute(
                """INSERT INTO action_review_comments (comment_id, action_id, project_id, author_id, content)
                   VALUES (%s, %s, %s, %s, %s)""",
                (comment_id, action_id, project_id, auth_user_id, content),
            )
            record_project_history(
                cur, next_id, project_id, auth_user_id,
                "review", action_id, "comment",
                f"초안 검토 의견 등록: {content[:80]}",
            )
        return jsonify({
            "ok": True,
            "data": {
                "comment_id": comment_id,
                "action_id": action_id,
                "project_id": project_id,
                "author_id": auth_user_id,
                "content": content,
            },
        }), 201

    # =========================================================================
    # 4. 변경 이력 & 초안 버전 백업·복원 (History & Version Restore)
    # =========================================================================
    @bp.get("/api/projects/<project_id>/history")
    @login_required
    def list_project_history(project_id, auth_user_id):
        try:
            limit = min(max(int(request.args.get("limit", 50)), 1), 200)
        except ValueError:
            limit = 50
        with get_cursor() as cur:
            _, _, err = require_project_read(cur, project_id, auth_user_id)
            if err:
                return err
            cur.execute(
                """SELECT h.history_id, h.project_id, h.actor_id, u.name AS actor_name,
                          h.target_type, h.target_id, h.action_type, h.summary, h.created_at
                   FROM project_history h
                   LEFT JOIN users u ON u.user_id = h.actor_id
                   WHERE h.project_id = %s
                   ORDER BY h.created_at DESC, h.history_id DESC
                   LIMIT %s""",
                (project_id, limit),
            )
            rows = fmt_dt(cur.fetchall(), "created_at")
        return jsonify({"ok": True, "project_id": project_id, "count": len(rows), "data": rows})

    @bp.get("/api/projects/<project_id>/actions/<action_id>/versions")
    @login_required
    def list_action_versions(project_id, action_id, auth_user_id):
        with get_cursor() as cur:
            _, _, err = require_project_read(cur, project_id, auth_user_id)
            if err:
                return err
            cur.execute(
                """SELECT v.version_id, v.action_id, v.project_id, v.version_no,
                          v.action_title, v.ai_draft, v.edited_draft,
                          v.created_by, u.name AS created_by_name, v.reason, v.created_at
                   FROM action_versions v
                   LEFT JOIN users u ON u.user_id = v.created_by
                   WHERE v.project_id = %s AND v.action_id = %s
                   ORDER BY v.version_no DESC""",
                (project_id, action_id),
            )
            rows = fmt_dt(cur.fetchall(), "created_at")
        return jsonify({"ok": True, "action_id": action_id, "count": len(rows), "data": rows})

    @bp.post("/api/projects/<project_id>/actions/<action_id>/versions")
    @login_required
    def create_action_version_snapshot(project_id, action_id, auth_user_id):
        body = request.get_json(silent=True) or {}
        reason = (body.get("reason") or "manual_snapshot").strip() or "manual_snapshot"
        with get_cursor(commit=True) as cur:
            _, _, err = require_project_write(cur, project_id, auth_user_id)
            if err:
                return err
            snap = snapshot_action_version(cur, next_id, project_id, action_id, auth_user_id, reason=reason)
            if not snap:
                return _bad("개선과제(초안)를 찾을 수 없습니다.", 404)
            record_project_history(
                cur, next_id, project_id, auth_user_id,
                "draft", action_id, "update",
                f"초안 v{snap['version_no']} 버전 스냅샷 보관 ({reason})",
            )
        return jsonify({"ok": True, "data": snap}), 201

    @bp.post("/api/projects/<project_id>/actions/<action_id>/versions/<version_id>/restore")
    @login_required
    def restore_action_version(project_id, action_id, version_id, auth_user_id):
        with get_cursor(commit=True) as cur:
            _, _, err = require_project_write(cur, project_id, auth_user_id)
            if err:
                return err
            cur.execute(
                """SELECT version_id, version_no, action_title, ai_draft, edited_draft
                   FROM action_versions
                   WHERE version_id = %s AND action_id = %s AND project_id = %s""",
                (version_id, action_id, project_id),
            )
            ver = cur.fetchone()
            if not ver:
                return _bad("복원할 버전을 찾을 수 없습니다.", 404)

            # 복원 전 현재 초안을 자동 백업해 유실 방지
            backup = snapshot_action_version(
                cur, next_id, project_id, action_id, auth_user_id, reason="restore_backup"
            )
            cur.execute(
                """UPDATE actions
                   SET action_title = COALESCE(%s, action_title),
                       ai_draft = %s,
                       edited_draft = %s
                   WHERE action_id = %s AND project_id = %s""",
                (ver["action_title"], ver["ai_draft"], ver["edited_draft"], action_id, project_id),
            )
            record_project_history(
                cur, next_id, project_id, auth_user_id,
                "draft", action_id, "restore",
                f"초안을 v{ver['version_no']}({version_id}) 버전으로 복원",
            )
        return jsonify({
            "ok": True,
            "data": {
                "action_id": action_id,
                "restored_version_id": version_id,
                "restored_version_no": ver["version_no"],
                "auto_backup_version": backup,
                "ai_draft": ver["ai_draft"],
                "edited_draft": ver["edited_draft"],
            },
        })

    app.register_blueprint(bp)
    return bp
