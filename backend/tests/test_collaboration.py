"""Enterprise 작업실 협업 API 단위 테스트 (DB 미접속 인메모리 Mock)."""
import contextlib
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import app as backend_app


class FakeCollabCursor:
    """collaboration.py 쿼리를 인메모리 dict로 시뮬레이션하는 가짜 커서."""

    def __init__(self, store):
        self.store = store
        self._rows = []
        self.rowcount = 0

    def execute(self, sql, params=None):
        s = " ".join(sql.split())
        p = tuple(params or ())
        self._rows = []
        self.rowcount = 0

        # version_no max check (must precede generic _next_id MAX() check)
        if "SELECT COALESCE(MAX(version_no), 0) AS max_ver FROM action_versions" in s:
            vers = [v["version_no"] for v in self.store["action_versions"] if v["action_id"] == p[0]]
            self._rows = [{"max_ver": max(vers) if vers else 0}]
            return

        # MAX ID helper (_next_id)
        if s.startswith("SELECT ") and "MAX(" in s and "FROM " in s:
            for tbl, col in [
                ("organizations", "org_id"),
                ("organization_members", "member_id"),
                ("project_members", "pm_id"),
                ("action_review_comments", "comment_id"),
                ("action_versions", "version_id"),
                ("project_history", "history_id"),
            ]:
                if f"FROM {tbl}" in s:
                    nums = [int(r[col].split("_")[-1]) for r in self.store[tbl]]
                    self._rows = [{"n": max(nums) if nums else 0}]
                    return
            self._rows = [{"n": 0}]
            return

        # users lookup
        if "FROM users WHERE user_id = %s" in s:
            self._rows = [u.copy() for u in self.store["users"] if u["user_id"] == p[0]]
            return
        if "FROM users WHERE LOWER(email) = %s" in s:
            self._rows = [u.copy() for u in self.store["users"] if u["email"].lower() == p[0].lower()]
            return

        # projects lookup
        if "FROM projects WHERE project_id = %s" in s:
            self._rows = [pr.copy() for pr in self.store["projects"] if pr["project_id"] == p[0]]
            return

        # organizations
        if s.startswith("INSERT INTO organizations"):
            self.store["organizations"].append({
                "org_id": p[0], "name": p[1], "owner_id": p[2], "created_at": "2026-12-16 10:00:00"
            })
            self.rowcount = 1
            return
        if "FROM organizations o JOIN organization_members m" in s:
            uid, email = p[0], p[1]
            out = []
            for m in self.store["organization_members"]:
                if m["user_id"] == uid or m["invite_email"].lower() == email.lower():
                    org = next((o for o in self.store["organizations"] if o["org_id"] == m["org_id"]), None)
                    if org:
                        out.append({
                            "org_id": org["org_id"], "name": org["name"], "owner_id": org["owner_id"],
                            "created_at": org["created_at"], "member_id": m["member_id"],
                            "my_role": m["role"], "member_status": m["status"],
                        })
            self._rows = out
            return

        # organization_members
        if s.startswith("INSERT INTO organization_members"):
            if "'active'" in s:
                self.store["organization_members"].append({
                    "member_id": p[0], "org_id": p[1], "user_id": p[2], "invite_email": p[3],
                    "role": "admin", "status": "active", "invited_by": p[4],
                    "created_at": "2026-12-16 10:00:00", "accepted_at": p[5],
                })
            else:
                self.store["organization_members"].append({
                    "member_id": p[0], "org_id": p[1], "user_id": p[2], "invite_email": p[3],
                    "role": p[4], "status": "invited", "invited_by": p[5],
                    "created_at": "2026-12-16 10:00:00", "accepted_at": None,
                })
            self.rowcount = 1
            return
        if "FROM organization_members WHERE org_id = %s AND (user_id = %s OR invite_email = %s)" in s:
            self._rows = [m.copy() for m in self.store["organization_members"]
                          if m["org_id"] == p[0] and (m["user_id"] == p[1] or m["invite_email"].lower() == p[2].lower())]
            return
        if "FROM organization_members m LEFT JOIN users u" in s:
            users_by_id = {u["user_id"]: u for u in self.store["users"]}
            out = []
            for m in self.store["organization_members"]:
                if m["org_id"] == p[0]:
                    row = m.copy()
                    row["user_name"] = users_by_id.get(m["user_id"], {}).get("name")
                    out.append(row)
            self._rows = out
            return
        if "FROM organization_members WHERE org_id = %s AND user_id = %s AND status = 'active'" in s:
            self._rows = [m.copy() for m in self.store["organization_members"]
                          if m["org_id"] == p[0] and m["user_id"] == p[1] and m["status"] == "active"]
            return
        if "FROM organization_members WHERE org_id = %s AND invite_email = %s" in s:
            self._rows = [m.copy() for m in self.store["organization_members"]
                          if m["org_id"] == p[0] and m["invite_email"].lower() == p[1].lower()]
            return
        if "FROM organization_members WHERE member_id = %s" in s:
            self._rows = [m.copy() for m in self.store["organization_members"] if m["member_id"] == p[0]]
            return
        if s.startswith("UPDATE organization_members SET user_id = %s"):
            for m in self.store["organization_members"]:
                if m["member_id"] == p[2]:
                    m["user_id"] = p[0]
                    m["status"] = "active"
                    m["accepted_at"] = p[1]
                    self.rowcount = 1
            return
        if "FROM organization_members WHERE org_id = %s AND (user_id = %s OR member_id = %s)" in s:
            self._rows = [m.copy() for m in self.store["organization_members"]
                          if m["org_id"] == p[0] and (m["user_id"] == p[1] or m["member_id"] == p[2])]
            return
        if "SELECT COUNT(*) AS cnt FROM organization_members WHERE org_id = %s AND role = 'admin' AND status = 'active'" in s:
            cnt = sum(1 for m in self.store["organization_members"]
                      if m["org_id"] == p[0] and m["role"] == "admin" and m["status"] == "active")
            self._rows = [{"cnt": cnt}]
            return
        if s.startswith("DELETE FROM organization_members WHERE member_id = %s"):
            before = len(self.store["organization_members"])
            self.store["organization_members"] = [m for m in self.store["organization_members"] if m["member_id"] != p[0]]
            self.rowcount = before - len(self.store["organization_members"])
            return

        # project_members
        if "FROM project_members WHERE project_id = %s AND user_id = %s" in s:
            self._rows = [pm.copy() for pm in self.store["project_members"]
                          if pm["project_id"] == p[0] and pm["user_id"] == p[1]]
            return
        if "FROM project_members pm LEFT JOIN users u" in s:
            users_by_id = {u["user_id"]: u for u in self.store["users"]}
            out = []
            for pm in self.store["project_members"]:
                if pm["project_id"] == p[0]:
                    row = pm.copy()
                    u = users_by_id.get(pm["user_id"], {})
                    row["user_name"] = u.get("name")
                    row["email"] = u.get("email")
                    out.append(row)
            self._rows = out
            return
        if s.startswith("INSERT INTO project_members"):
            self.store["project_members"].append({
                "pm_id": p[0], "project_id": p[1], "user_id": p[2], "role": p[3], "added_by": p[4],
                "created_at": "2026-12-16 10:00:00", "updated_at": "2026-12-16 10:00:00",
            })
            self.rowcount = 1
            return
        if s.startswith("UPDATE project_members SET role = %s"):
            for pm in self.store["project_members"]:
                if pm["pm_id"] == p[2]:
                    pm["role"] = p[0]
                    pm["added_by"] = p[1]
                    self.rowcount = 1
            return
        if s.startswith("DELETE FROM project_members WHERE project_id = %s AND user_id = %s"):
            before = len(self.store["project_members"])
            self.store["project_members"] = [
                pm for pm in self.store["project_members"]
                if not (pm["project_id"] == p[0] and pm["user_id"] == p[1])
            ]
            self.rowcount = before - len(self.store["project_members"])
            return

        # actions
        if "FROM actions WHERE action_id = %s AND project_id = %s" in s:
            self._rows = [a.copy() for a in self.store["actions"]
                          if a["action_id"] == p[0] and a["project_id"] == p[1]]
            return
        if s.startswith("UPDATE actions SET review_status = %s"):
            for a in self.store["actions"]:
                if a["action_id"] == p[5] and a["project_id"] == p[6]:
                    a["review_status"] = p[0]
                    a["requested_by"] = p[1]
                    a["requested_at"] = p[2]
                    a["approved_by"] = p[3]
                    a["approved_at"] = p[4]
                    self.rowcount = 1
            return
        if s.startswith("UPDATE actions SET action_title = COALESCE"):
            for a in self.store["actions"]:
                if a["action_id"] == p[3] and a["project_id"] == p[4]:
                    if p[0] is not None:
                        a["action_title"] = p[0]
                    a["ai_draft"] = p[1]
                    a["edited_draft"] = p[2]
                    self.rowcount = 1
            return

        # action_review_comments
        if s.startswith("INSERT INTO action_review_comments"):
            self.store["action_review_comments"].append({
                "comment_id": p[0], "action_id": p[1], "project_id": p[2],
                "author_id": p[3], "content": p[4], "created_at": "2026-12-16 10:05:00",
            })
            self.rowcount = 1
            return
        if "FROM action_review_comments c LEFT JOIN users u" in s:
            users_by_id = {u["user_id"]: u for u in self.store["users"]}
            out = []
            for c in self.store["action_review_comments"]:
                if c["project_id"] == p[0] and c["action_id"] == p[1]:
                    row = c.copy()
                    row["author_name"] = users_by_id.get(c["author_id"], {}).get("name")
                    out.append(row)
            self._rows = out
            return

        # action_versions
        if "SELECT COALESCE(MAX(version_no), 0) AS max_ver FROM action_versions" in s:
            vers = [v["version_no"] for v in self.store["action_versions"] if v["action_id"] == p[0]]
            self._rows = [{"max_ver": max(vers) if vers else 0}]
            return
        if s.startswith("INSERT INTO action_versions"):
            self.store["action_versions"].append({
                "version_id": p[0], "action_id": p[1], "project_id": p[2], "version_no": p[3],
                "action_title": p[4], "ai_draft": p[5], "edited_draft": p[6],
                "created_by": p[7], "reason": p[8], "created_at": "2026-12-16 10:10:00",
            })
            self.rowcount = 1
            return
        if "FROM action_versions v LEFT JOIN users u" in s:
            users_by_id = {u["user_id"]: u for u in self.store["users"]}
            out = []
            for v in sorted(self.store["action_versions"], key=lambda x: -x["version_no"]):
                if v["project_id"] == p[0] and v["action_id"] == p[1]:
                    row = v.copy()
                    row["created_by_name"] = users_by_id.get(v["created_by"], {}).get("name")
                    out.append(row)
            self._rows = out
            return
        if "FROM action_versions WHERE version_id = %s AND action_id = %s AND project_id = %s" in s:
            self._rows = [v.copy() for v in self.store["action_versions"]
                          if v["version_id"] == p[0] and v["action_id"] == p[1] and v["project_id"] == p[2]]
            return

        # project_history
        if s.startswith("INSERT INTO project_history"):
            self.store["project_history"].append({
                "history_id": p[0], "project_id": p[1], "actor_id": p[2], "target_type": p[3],
                "target_id": p[4], "action_type": p[5], "summary": p[6], "created_at": "2026-12-16 10:15:00",
            })
            self.rowcount = 1
            return
        if "FROM project_history h LEFT JOIN users u" in s:
            users_by_id = {u["user_id"]: u for u in self.store["users"]}
            out = []
            for h in reversed(self.store["project_history"]):
                if h["project_id"] == p[0]:
                    row = h.copy()
                    row["actor_name"] = users_by_id.get(h["actor_id"], {}).get("name")
                    out.append(row)
            self._rows = out[: p[1]]
            return

        raise AssertionError(f"Unexpected SQL in FakeCollabCursor: {s}")

    def fetchone(self):
        return self._rows[0] if self._rows else None

    def fetchall(self):
        return list(self._rows)


class CollaborationTests(unittest.TestCase):
    def setUp(self):
        self.store = {
            "users": [
                {"user_id": "USER_0001", "name": "관리자", "email": "admin@festaview.kr"},
                {"user_id": "USER_0002", "name": "편집자", "email": "editor@festaview.kr"},
                {"user_id": "USER_0003", "name": "열람자", "email": "viewer@festaview.kr"},
            ],
            "projects": [
                {"project_id": "PRJ_001", "user_id": "USER_0001", "title": "2026 상주 삼백 라이딩 페스타"},
            ],
            "actions": [
                {
                    "action_id": "ACT_001", "project_id": "PRJ_001",
                    "action_title": "주차 셔틀 연장",
                    "ai_draft": "초기 AI 초안 v1",
                    "edited_draft": "관리자 편집본 v1",
                    "review_status": "작성 중",
                    "requested_by": None, "requested_at": None,
                    "approved_by": None, "approved_at": None,
                },
            ],
            "organizations": [],
            "organization_members": [],
            "project_members": [],
            "action_review_comments": [],
            "action_versions": [],
            "project_history": [],
        }

        @contextlib.contextmanager
        def fake_get_cursor(commit=False):
            yield FakeCollabCursor(self.store)

        self.patcher = patch.object(backend_app, "get_cursor", fake_get_cursor)
        self.patcher.start()
        self.client = backend_app.app.test_client()
        self.t_admin = {"Authorization": f"Bearer {backend_app._issue_token('USER_0001')}"}
        self.t_editor = {"Authorization": f"Bearer {backend_app._issue_token('USER_0002')}"}
        self.t_viewer = {"Authorization": f"Bearer {backend_app._issue_token('USER_0003')}"}

    def tearDown(self):
        self.patcher.stop()

    def test_1_org_create_invite_accept_and_remove(self):
        # 비로그인 차단 401
        self.assertEqual(self.client.get("/api/orgs").status_code, 401)

        # 조직 생성
        r = self.client.post("/api/orgs", json={"name": "상주시 축제기획팀"}, headers=self.t_admin)
        self.assertEqual(r.status_code, 201)
        org_id = r.get_json()["data"]["org_id"]

        # 팀원 초대 (관리자만 가능)
        inv = self.client.post(
            f"/api/orgs/{org_id}/invitations",
            json={"email": "editor@festaview.kr", "role": "editor"},
            headers=self.t_admin,
        )
        self.assertEqual(inv.status_code, 201)
        invite_id = inv.get_json()["data"]["invite_id"]

        # 타인이 초대 수락 시도 -> 403
        self.assertEqual(
            self.client.post(f"/api/orgs/invitations/{invite_id}/accept", headers=self.t_viewer).status_code,
            403,
        )

        # 본인 수락 -> active
        acc = self.client.post(f"/api/orgs/invitations/{invite_id}/accept", headers=self.t_editor)
        self.assertEqual(acc.status_code, 200)
        self.assertEqual(acc.get_json()["data"]["status"], "active")

        # 편집자는 초대 권한 없음 -> 403
        self.assertEqual(
            self.client.post(
                f"/api/orgs/{org_id}/invitations",
                json={"email": "viewer@festaview.kr", "role": "viewer"},
                headers=self.t_editor,
            ).status_code,
            403,
        )

        # 팀원 제거 (마지막 관리자는 제거 불가 400, 일반 팀원은 200)
        self.assertEqual(
            self.client.delete(f"/api/orgs/{org_id}/members/USER_0001", headers=self.t_admin).status_code,
            400,
        )
        self.assertEqual(
            self.client.delete(f"/api/orgs/{org_id}/members/USER_0002", headers=self.t_admin).status_code,
            200,
        )

    def test_2_project_roles_and_viewer_write_blocked_403(self):
        # 관리자가 편집자/열람자 권한 부여
        self.assertEqual(
            self.client.put("/api/projects/PRJ_001/members/USER_0002", json={"role": "editor"}, headers=self.t_admin).status_code,
            200,
        )
        self.assertEqual(
            self.client.put("/api/projects/PRJ_001/members/USER_0003", json={"role": "viewer"}, headers=self.t_admin).status_code,
            200,
        )

        # 열람자는 조회(GET)는 가능
        m_res = self.client.get("/api/projects/PRJ_001/members", headers=self.t_viewer)
        self.assertEqual(m_res.status_code, 200)
        self.assertEqual(m_res.get_json()["my_role"], "viewer")
        self.assertEqual(m_res.get_json()["count"], 3)

        # 열람자는 검토 상태 변경 / 의견 등록 / 버전 스냅샷 모두 API 레벨 403 차단
        self.assertEqual(
            self.client.patch(
                "/api/projects/PRJ_001/actions/ACT_001/review-status",
                json={"status": "검토 요청"},
                headers=self.t_viewer,
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                "/api/projects/PRJ_001/actions/ACT_001/comments",
                json={"content": "열람자 작성 시도"},
                headers=self.t_viewer,
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                "/api/projects/PRJ_001/actions/ACT_001/versions",
                json={"reason": "manual"},
                headers=self.t_viewer,
            ).status_code,
            403,
        )

    def test_3_draft_review_workflow_and_comments(self):
        self.client.put("/api/projects/PRJ_001/members/USER_0002", json={"role": "editor"}, headers=self.t_admin)

        # 편집자가 검토 요청 -> requested_by/at 기록
        req = self.client.patch(
            "/api/projects/PRJ_001/actions/ACT_001/review-status",
            json={"status": "검토 요청"},
            headers=self.t_editor,
        )
        self.assertEqual(req.status_code, 200)
        self.assertEqual(req.get_json()["data"]["requested_by"], "USER_0002")
        self.assertIsNotNone(req.get_json()["data"]["requested_at"])

        # 편집자는 최종 승인 불가 -> 403
        self.assertEqual(
            self.client.patch(
                "/api/projects/PRJ_001/actions/ACT_001/review-status",
                json={"status": "승인"},
                headers=self.t_editor,
            ).status_code,
            403,
        )

        # 관리자가 검토 의견 등록 후 승인 -> approved_by/at 기록
        cmt = self.client.post(
            "/api/projects/PRJ_001/actions/ACT_001/comments",
            json={"content": "셔틀 연장 시간 40분 기준 확인 완료"},
            headers=self.t_admin,
        )
        self.assertEqual(cmt.status_code, 201)

        app_res = self.client.patch(
            "/api/projects/PRJ_001/actions/ACT_001/review-status",
            json={"status": "승인"},
            headers=self.t_admin,
        )
        self.assertEqual(app_res.status_code, 200)
        self.assertEqual(app_res.get_json()["data"]["approved_by"], "USER_0001")
        self.assertIsNotNone(app_res.get_json()["data"]["approved_at"])

        # 의견 목록 조회 확인
        cmts = self.client.get("/api/projects/PRJ_001/actions/ACT_001/comments", headers=self.t_editor)
        self.assertEqual(cmts.status_code, 200)
        self.assertEqual(cmts.get_json()["count"], 1)

    def test_4_version_backup_restore_and_project_history(self):
        # 현재 초안 v1 스냅샷 보관
        snap = self.client.post(
            "/api/projects/PRJ_001/actions/ACT_001/versions",
            json={"reason": "regenerate_backup"},
            headers=self.t_admin,
        )
        self.assertEqual(snap.status_code, 201)
        v1_id = snap.get_json()["data"]["version_id"]

        # 초안이 v2로 재생성/수정된 상태 시뮬레이션
        self.store["actions"][0]["ai_draft"] = "재생성 AI 초안 v2"
        self.store["actions"][0]["edited_draft"] = "수정본 v2"

        # v1으로 복원 -> 현재 v2도 자동 백업(restore_backup)되면서 v1 내용 복원!
        res = self.client.post(
            f"/api/projects/PRJ_001/actions/ACT_001/versions/{v1_id}/restore",
            headers=self.t_admin,
        )
        self.assertEqual(res.status_code, 200)
        body = res.get_json()["data"]
        self.assertEqual(body["edited_draft"], "관리자 편집본 v1")
        self.assertEqual(body["auto_backup_version"]["version_no"], 2)

        # 버전 목록(v2 백업 + v1 원본) 및 변경 이력 조회 확인
        vers = self.client.get("/api/projects/PRJ_001/actions/ACT_001/versions", headers=self.t_admin)
        self.assertEqual(vers.get_json()["count"], 2)

        hist = self.client.get("/api/projects/PRJ_001/history", headers=self.t_admin)
        self.assertEqual(hist.status_code, 200)
        self.assertGreaterEqual(hist.get_json()["count"], 2)
        self.assertEqual(hist.get_json()["data"][0]["action_type"], "restore")

    def test_5_public_user_includes_subscription_mode(self):
        u_single = backend_app._public_user({"user_id": "USER_0001", "plan_type": "PRO", "subscription_mode": "single"})
        u_recur = backend_app._public_user({"user_id": "USER_0002", "plan_type": "PRO", "subscription_mode": "RECURRING"})
        u_free = backend_app._public_user({"user_id": "USER_0003", "plan_type": "FREE"})
        self.assertEqual(u_single["subscription_mode"], "SINGLE")
        self.assertEqual(u_recur["subscription_mode"], "RECURRING")
        self.assertIsNone(u_free["subscription_mode"])


if __name__ == "__main__":
    unittest.main()
