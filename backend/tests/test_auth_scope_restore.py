import os
os.environ.setdefault("SECRET_KEY", "local-unit-test-key-not-for-deployment")
"""Auth access control, project-scoped doc isolation, and work save/restore tests."""
import sys
import unittest
from contextlib import contextmanager
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import app as backend


class InMemoryDB:
    def __init__(self):
        self.reset()

    def reset(self):
        self.users = {"USER_A": {"plan_type": "ENTERPRISE"}, "USER_B": {"plan_type": "FREE"},
                      "USER_V": {"plan_type": "FREE"}, "USER_E": {"plan_type": "PRO"}}
        # SQL 20 협업: PRJ_A에 열람자 USER_V, 편집자 USER_E 참여
        self.project_members = [
            {"project_id": "PRJ_A", "user_id": "USER_V", "role": "viewer"},
            {"project_id": "PRJ_A", "user_id": "USER_E", "role": "editor"},
        ]
        self.history = []
        self.projects = {
            "PRJ_A": {
                "project_id": "PRJ_A",
                "user_id": "USER_A",
                "festival_id": "FEST_A",
                "festival_name": "상주곶감축제",
                "title": "A의 프로젝트",
                "stage": "대조",
                "doc_count": 1,
                "updated_at": "2026-12-11 14:00:00",
            },
            "PRJ_B": {
                "project_id": "PRJ_B",
                "user_id": "USER_B",
                "festival_id": "FEST_A",
                "festival_name": "상주곶감축제",
                "title": "B의 프로젝트",
                "stage": "등록",
                "doc_count": 0,
                "updated_at": "2026-12-11 14:05:00",
            },
        }
        self.official_docs = [
            {
                "doc_id": "DOC_SHARED",
                "festival_id": "FEST_A",
                "project_id": None,
                "year": 2026,
                "title": "나라장터 공용 과업지시서",
                "category_id": "CAT_PARKING",
                "clause_summary": "공용 주차 안내 조항",
                "page_ref": "p.1",
            },
            {
                "doc_id": "DOC_PRIV_A",
                "festival_id": "FEST_A",
                "project_id": "PRJ_A",
                "year": 2026,
                "title": "A 전용 비공개 문서",
                "category_id": "CAT_PARKING",
                "clause_summary": "A 프로젝트 비밀 조항",
                "page_ref": "p.2",
            },
        ]
        self.actions = {
            "ACT_A": {
                "action_id": "ACT_A",
                "project_id": "PRJ_A",
                "doc_id": "DOC_PRIV_A",
                "category_id": "CAT_PARKING",
                "category_name": "주차",
                "official_clause": "A 프로젝트 비밀 조항",
                "review_finding": "주차 혼잡",
                "action_title": "주차 동선 보완",
                "ai_draft": "기본 AI 초안",
                "edited_draft": None,
                "extra_check_needed": "- 만차 시각 기록",
                "evidence_review_ids": "REV_1",
                "stage": "초안",
                "include_in_draft": 1,
                "review_status": "검토전",
                "updated_at": "2026-12-11 14:10:00",
            }
        }
        self.reviews = [
            {
                "review_id": f"REV_{i:02d}",
                "festival_id": "FEST_A",
                "festival_name": "상주곶감축제",
                "year": 2026,
                "source": "네이버 블로그",
                "category_id": "CAT_PARKING",
                "category_name": "주차",
                "tag_id": "TAG_PARK_JAM",
                "tag_name": "혼잡",
                "sentiment": "부정",
                "content": f"주차 혼잡 후기 {i}",
                "created_at": "2026-12-10",
            }
            for i in range(1, 26)
        ]


DB = InMemoryDB()


class FakeCursor:
    def __init__(self):
        self.rows = []
        self.rowcount = 0

    def execute(self, sql, params=()):
        s = " ".join(sql.split())
        self.rows = []
        self.rowcount = 0

        # SQL 20 협업 헬퍼 (collaboration.get_project_role / record_project_history / _next_id)
        if s.startswith("SELECT project_id, user_id, title FROM projects WHERE project_id = %s"):
            p = DB.projects.get(params[0])
            self.rows = [{"project_id": p["project_id"], "user_id": p["user_id"], "title": p["title"]}] if p else []
            return
        if s.startswith("SELECT role FROM project_members WHERE project_id = %s AND user_id = %s"):
            self.rows = [{"role": m["role"]} for m in DB.project_members
                         if m["project_id"] == params[0] and m["user_id"] == params[1]]
            return
        if s.startswith("SELECT COALESCE(MAX(CAST("):
            self.rows = [{"n": 0}]
            return
        if s.startswith("INSERT INTO project_history"):
            DB.history.append(params)
            self.rowcount = 1
            return
        if "LEFT JOIN project_members pm" in s and "OR pm.user_id IS NOT NULL" in s:
            uid = params[1]
            member_of = {m["project_id"]: m["role"] for m in DB.project_members if m["user_id"] == uid}
            self.rows = [dict(p, my_role="admin" if p["user_id"] == uid else member_of[p["project_id"]],
                              action_count=sum(1 for a in DB.actions.values() if a["project_id"] == p["project_id"]))
                         for p in DB.projects.values() if p["user_id"] == uid or p["project_id"] in member_of]
            return

        if s.startswith("SELECT COUNT(*) AS n FROM actions WHERE project_id = %s"):
            self.rows = [{"n": sum(1 for a in DB.actions.values() if a["project_id"] == params[0])}]
            return
        if s.startswith("SELECT COUNT(*) AS n FROM official_docs WHERE festival_id = %s AND project_id = %s"):
            self.rows = [{"n": sum(1 for d in DB.official_docs if d["festival_id"] == params[0] and d["project_id"] == params[1])}]
            return
        if s.startswith("SELECT plan_type FROM users WHERE user_id = %s"):
            user = DB.users.get(params[0])
            self.rows = [dict(user)] if user else []
            return

        # Projects lookup (single)
        if "FROM projects p JOIN festivals f" in s and "WHERE p.project_id = %s" in s:
            p = DB.projects.get(params[0])
            self.rows = [dict(p)] if p else []
            return
        if s.startswith("SELECT project_id, user_id, festival_id, title, stage, doc_count, updated_at FROM projects WHERE project_id = %s"):
            p = DB.projects.get(params[0])
            self.rows = [dict(p)] if p else []
            return
        # Projects list by user
        if "FROM projects p JOIN festivals f" in s and "WHERE p.user_id = %s" in s:
            uid = params[0]
            self.rows = [dict(p, action_count=sum(1 for a in DB.actions.values() if a["project_id"] == p["project_id"]))
                         for p in DB.projects.values() if p["user_id"] == uid]
            return
        if s.startswith("UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE project_id = %s"):
            self.rowcount = 1
            return
        if s.startswith("UPDATE projects SET doc_count = doc_count + 1"):
            DB.projects[params[0]]["doc_count"] += 1
            self.rowcount = 1
            return
        if s.startswith("UPDATE projects SET ") and "WHERE project_id = %s" in s:
            pid = params[-1]
            if pid in DB.projects:
                self.rowcount = 1
            return

        # Official docs (project-scoped + shared)
        if "FROM official_docs" in s and "project_id IS NULL OR project_id = %s" in s:
            if "AND category_id = %s" in s:
                fid, cid, pid = params
                self.rows = [dict(d) for d in DB.official_docs
                             if d["festival_id"] == fid and d["category_id"] == cid
                             and (d["project_id"] is None or d["project_id"] == pid)]
            else:
                fid, pid = params
                self.rows = [dict(d) for d in DB.official_docs
                             if d["festival_id"] == fid and (d["project_id"] is None or d["project_id"] == pid)]
            return
        if s.startswith("INSERT INTO official_docs"):
            doc_id, fid, pid, year, title, cid, summ, pref = params
            DB.official_docs.append({
                "doc_id": doc_id, "festival_id": fid, "project_id": pid,
                "year": year, "title": title, "category_id": cid,
                "clause_summary": summ, "page_ref": pref,
            })
            self.rowcount = 1
            return

        # Categories / festivals
        if s.startswith("SELECT festival_id, name, region FROM festivals WHERE festival_id = %s"):
            self.rows = [{"festival_id": "FEST_A", "name": "상주곶감축제", "region": "상주"}] if params[0] == "FEST_A" else []
            return
        if s.startswith("SELECT category_id, category_name FROM categories"):
            self.rows = [{"category_id": "CAT_PARKING", "category_name": "주차"}]
            return
        if s.startswith("SELECT category_id FROM categories"):
            self.rows = [{"category_id": "CAT_PARKING"}]
            return
        if s.startswith("SELECT category_name FROM categories WHERE category_id = %s"):
            self.rows = [{"category_name": "주차"}] if params[0] == "CAT_PARKING" else []
            return

        # Actions list / check / update / delete
        if "FROM actions a LEFT JOIN categories c" in s and "WHERE a.project_id = %s" in s:
            pid = params[0]
            self.rows = [dict(a) for a in DB.actions.values() if a["project_id"] == pid]
            return
        if s.startswith("SELECT action_id FROM actions WHERE action_id = %s AND project_id = %s"):
            aid, pid = params
            a = DB.actions.get(aid)
            self.rows = [{"action_id": aid}] if a and a["project_id"] == pid else []
            return
        if s.startswith("UPDATE actions SET ") and "WHERE action_id = %s AND project_id = %s" in s:
            aid, pid = params[-2], params[-1]
            set_part = s[len("UPDATE actions SET "):s.index(" WHERE action_id = %s")]
            cols = [c.split("=")[0].strip() for c in set_part.split(",")]
            for col, val in zip(cols, params[:-2]):
                DB.actions[aid][col] = val
            self.rowcount = 1
            return
        if "FROM actions WHERE action_id = %s" in s:
            a = DB.actions.get(params[0])
            self.rows = [dict(a)] if a else []
            return
        if s.startswith("DELETE FROM actions WHERE action_id = %s AND project_id = %s"):
            aid, pid = params
            a = DB.actions.get(aid)
            if a and a["project_id"] == pid:
                del DB.actions[aid]
                self.rowcount = 1
            return

        # Reviews count / stats / list / sources
        if s.startswith("SELECT COUNT(*) AS n FROM reviews"):
            self.rows = [{"n": len(DB.reviews)}]
            return
        if s.startswith("SELECT COUNT(*) AS total, SUM(sentiment = '부정') AS negative FROM reviews"):
            self.rows = [{"total": len(DB.reviews), "negative": len(DB.reviews)}]
            return
        if "GROUP BY category_id" in s and "FROM reviews" in s:
            self.rows = [{"category_id": "CAT_PARKING", "total": len(DB.reviews), "positive": 0, "negative": len(DB.reviews)}]
            return
        if "GROUP BY r.category_id, r.tag_id" in s:
            self.rows = [{"category_id": "CAT_PARKING", "tag_id": "TAG_PARK_JAM", "tag_name": "혼잡", "cnt": len(DB.reviews)}]
            return
        if s.startswith("SELECT DISTINCT source FROM reviews"):
            self.rows = [{"source": "네이버 블로그"}]
            return
        if "FROM reviews r" in s and "LIMIT %s OFFSET %s" in s:
            limit, offset = params[-2], params[-1]
            self.rows = [dict(r) for r in DB.reviews[offset:offset + limit]]
            return
        if "FROM reviews r" in s and "LIMIT %s" in s:
            limit = params[-1]
            self.rows = [dict(r) for r in DB.reviews[:limit]]
            return

    def fetchone(self):
        return self.rows[0] if self.rows else None

    def fetchall(self):
        return self.rows


@contextmanager
def fake_cursor(commit=False):
    yield FakeCursor()


class AuthScopeRestoreTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cursor_patch = patch.object(backend, "get_cursor", fake_cursor)
        cls.id_patch = patch.object(backend, "_next_id", lambda cur, table, col, prefix, width: f"{prefix}NEW")
        cls.cursor_patch.start()
        cls.id_patch.start()

    @classmethod
    def tearDownClass(cls):
        cls.cursor_patch.stop()
        cls.id_patch.stop()

    def setUp(self):
        DB.reset()
        self.client = backend.app.test_client()
        self.headers_a = {"Authorization": f"Bearer {backend._issue_token('USER_A')}"}
        self.headers_b = {"Authorization": f"Bearer {backend._issue_token('USER_B')}"}

    def test_unauthenticated_workspace_blocked_401(self):
        cases = [
            ("GET", "/api/projects", None),
            ("POST", "/api/projects", {"festival_id": "FEST_A", "title": "무단"}),
            ("GET", "/api/projects/PRJ_A", None),
            ("PATCH", "/api/projects/PRJ_A", {"title": "변경"}),
            ("POST", "/api/projects/PRJ_A/duplicate", {}),
            ("DELETE", "/api/projects/PRJ_A", None),
            ("GET", "/api/projects/PRJ_A/docs", None),
            ("POST", "/api/projects/PRJ_A/docs", {"title": "문서", "text": "주차 안내"}),
            ("GET", "/api/projects/PRJ_A/compare", None),
            ("GET", "/api/projects/PRJ_A/actions", None),
            ("PATCH", "/api/projects/PRJ_A/actions/ACT_A", {"review_status": "확정"}),
            ("DELETE", "/api/projects/PRJ_A/actions/ACT_A", None),
            ("POST", "/api/projects/PRJ_A/actions/generate", {"category_id": "CAT_PARKING", "use_llm": False}),
        ]
        for method, path, payload in cases:
            with self.subTest(method=method, path=path):
                res = self.client.open(path, method=method, json=payload)
                self.assertEqual(res.status_code, 401)

    def test_other_user_access_blocked_403(self):
        cases = [
            ("GET", "/api/projects?user_id=USER_A", None),
            ("POST", "/api/projects", {"user_id": "USER_A", "festival_id": "FEST_A", "title": "사칭"}),
            ("GET", "/api/projects/PRJ_A", None),
            ("PATCH", "/api/projects/PRJ_A", {"title": "탈취"}),
            ("POST", "/api/projects/PRJ_A/duplicate", {}),
            ("DELETE", "/api/projects/PRJ_A", None),
            ("GET", "/api/projects/PRJ_A/docs", None),
            ("POST", "/api/projects/PRJ_A/docs", {"title": "문서", "items": [{"category_id": "CAT_PARKING", "clause_summary": "x"}]}),
            ("GET", "/api/projects/PRJ_A/compare", None),
            ("GET", "/api/projects/PRJ_A/actions", None),
            ("PATCH", "/api/projects/PRJ_A/actions/ACT_A", {"edited_draft": "변조"}),
            ("DELETE", "/api/projects/PRJ_A/actions/ACT_A", None),
            ("POST", "/api/projects/PRJ_A/actions/generate", {"category_id": "CAT_PARKING", "use_llm": False}),
        ]
        for method, path, payload in cases:
            with self.subTest(method=method, path=path):
                res = self.client.open(path, method=method, headers=self.headers_b, json=payload)
                self.assertEqual(res.status_code, 403)

    def test_project_doc_isolation_in_docs_and_compare(self):
        # User A sees both shared + PRJ_A private doc
        res_a = self.client.get("/api/projects/PRJ_A/compare", headers=self.headers_a)
        self.assertEqual(res_a.status_code, 200)
        clauses_a = [c["doc_id"] for c in res_a.get_json()["categories"][0]["official_clauses"]]
        self.assertIn("DOC_SHARED", clauses_a)
        self.assertIn("DOC_PRIV_A", clauses_a)

        # User B on the SAME festival (FEST_A) must NOT see PRJ_A's private doc
        res_b = self.client.get("/api/projects/PRJ_B/compare", headers=self.headers_b)
        self.assertEqual(res_b.status_code, 200)
        clauses_b = [c["doc_id"] for c in res_b.get_json()["categories"][0]["official_clauses"]]
        self.assertIn("DOC_SHARED", clauses_b)
        self.assertNotIn("DOC_PRIV_A", clauses_b)

        # User B's /docs endpoint also excludes PRJ_A's private doc
        docs_b = self.client.get("/api/projects/PRJ_B/docs", headers=self.headers_b)
        self.assertEqual(docs_b.status_code, 200)
        doc_ids_b = [d["doc_id"] for d in docs_b.get_json()["data"]]
        self.assertEqual(doc_ids_b, ["DOC_SHARED"])

    def test_edit_draft_and_restore_on_relogin(self):
        # 1) Save edited draft + review status + include_in_draft flag
        patch_res = self.client.patch(
            "/api/projects/PRJ_A/actions/ACT_A",
            headers=self.headers_a,
            json={
                "action_title": "주차장 안내요원 2배 확충",
                "edited_draft": "팀장님 검수 반영 최종 보완 초안입니다.",
                "include_in_draft": False,
                "review_status": "검토전",  # 옛 값은 새 값(작성 중)으로 바꿔 저장
            },
        )
        self.assertEqual(patch_res.status_code, 200)
        saved = patch_res.get_json()["data"]
        self.assertEqual(saved["edited_draft"], "팀장님 검수 반영 최종 보완 초안입니다.")
        self.assertFalse(saved["include_in_draft"])
        self.assertEqual(saved["review_status"], "작성 중")

        # 2) Simulate fresh browser / re-login with new token for USER_A
        fresh_client = backend.app.test_client()
        fresh_headers = {"Authorization": f"Bearer {backend._issue_token('USER_A')}"}
        restore_res = fresh_client.get("/api/projects/PRJ_A/actions", headers=fresh_headers)
        self.assertEqual(restore_res.status_code, 200)
        restored = restore_res.get_json()["data"][0]
        self.assertEqual(restored["action_title"], "주차장 안내요원 2배 확충")
        self.assertEqual(restored["edited_draft"], "팀장님 검수 반영 최종 보완 초안입니다.")
        self.assertEqual(restored["effective_draft"], "팀장님 검수 반영 최종 보완 초안입니다.")
        self.assertFalse(restored["include_in_draft"])
        self.assertEqual(restored["review_status"], "작성 중")

    def test_patch_cannot_bypass_review_approval(self):
        # 승인(옛 값 확정 포함)·검토 요청·보완 요청은 review-status API로만 변경 가능 (409)
        for status in ("확정", "승인", "검토중", "검토 요청", "보완 요청"):
            with self.subTest(status=status):
                res = self.client.patch("/api/projects/PRJ_A/actions/ACT_A", headers=self.headers_a,
                                        json={"review_status": status})
                self.assertEqual(res.status_code, 409)
        self.assertEqual(DB.actions["ACT_A"]["review_status"], "검토전")
        bad = self.client.patch("/api/projects/PRJ_A/actions/ACT_A", headers=self.headers_a,
                                json={"review_status": "아무값"})
        self.assertEqual(bad.status_code, 400)

    def test_viewer_member_can_read_but_not_write(self):
        headers_v = {"Authorization": f"Bearer {backend._issue_token('USER_V')}"}
        for path in ("/api/projects/PRJ_A", "/api/projects/PRJ_A/docs",
                     "/api/projects/PRJ_A/compare", "/api/projects/PRJ_A/actions"):
            with self.subTest(read=path):
                self.assertEqual(self.client.get(path, headers=headers_v).status_code, 200)
        detail = self.client.get("/api/projects/PRJ_A", headers=headers_v).get_json()["data"]
        self.assertEqual(detail["my_role"], "viewer")
        self.assertFalse(detail["permissions"]["can_edit"])

        writes = [
            ("PATCH", "/api/projects/PRJ_A", {"title": "열람자 수정"}),
            ("POST", "/api/projects/PRJ_A/duplicate", {}),
            ("DELETE", "/api/projects/PRJ_A", None),
            ("POST", "/api/projects/PRJ_A/docs", {"title": "문서", "items": [{"category_id": "CAT_PARKING", "clause_summary": "x"}]}),
            ("PATCH", "/api/projects/PRJ_A/actions/ACT_A", {"edited_draft": "열람자 변조"}),
            ("DELETE", "/api/projects/PRJ_A/actions/ACT_A", None),
            ("POST", "/api/projects/PRJ_A/actions/generate", {"category_id": "CAT_PARKING", "use_llm": False}),
        ]
        for method, path, payload in writes:
            with self.subTest(write=f"{method} {path}"):
                res = self.client.open(path, method=method, headers=headers_v, json=payload)
                self.assertEqual(res.status_code, 403)
        self.assertEqual(DB.actions["ACT_A"]["edited_draft"], None)
        self.assertIn("ACT_A", DB.actions)

    def test_editor_member_can_edit_but_not_delete_project(self):
        headers_e = {"Authorization": f"Bearer {backend._issue_token('USER_E')}"}
        res = self.client.patch("/api/projects/PRJ_A/actions/ACT_A", headers=headers_e,
                                json={"edited_draft": "편집자 수정본"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(DB.actions["ACT_A"]["edited_draft"], "편집자 수정본")
        self.assertTrue(any(h[1] == "PRJ_A" and h[2] == "USER_E" for h in DB.history))
        self.assertEqual(self.client.delete("/api/projects/PRJ_A", headers=headers_e).status_code, 403)
        self.assertIn("PRJ_A", DB.projects)

    def test_project_list_includes_member_projects_with_role(self):
        headers_v = {"Authorization": f"Bearer {backend._issue_token('USER_V')}"}
        rows = self.client.get("/api/projects", headers=headers_v).get_json()["data"]
        self.assertEqual([(r["project_id"], r["my_role"]) for r in rows], [("PRJ_A", "viewer")])
        own = self.client.get("/api/projects", headers=self.headers_a).get_json()["data"]
        self.assertEqual([(r["project_id"], r["my_role"]) for r in own], [("PRJ_A", "admin")])

    def test_member_only_review_access(self):
        guest_res = self.client.get("/api/festivals/FEST_A/reviews?limit=25&offset=5")
        self.assertEqual(guest_res.status_code, 401)
        self.assertFalse(guest_res.get_json()["ok"])

        # Enterprise user gets full limit=25
        auth_res = self.client.get("/api/festivals/FEST_A/reviews?limit=25", headers=self.headers_a)
        self.assertEqual(auth_res.status_code, 200)
        a = auth_res.get_json()
        self.assertTrue(a["authenticated"])
        self.assertFalse(a["guest_limited"])
        self.assertEqual(len(a["data"]), 25)
        self.assertFalse(a["review_limited"])

    def test_public_home_summary_excludes_evidence(self):
        payload = {"ok": True, "festival": {}, "overall": {"total": 40},
                   "categories": [], "issues": [{"content": "private review"}], "sources": []}
        with patch.object(backend, "festival_summary", return_value=backend.app.json.response(payload)):
            response = self.client.get("/api/home/festivals/FEST_A/summary")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(set(response.get_json()), {"ok", "festival", "overall", "categories"})
        with patch.object(backend, "list_festivals", return_value=backend.app.json.response({"ok": True, "data": []})):
            self.assertEqual(self.client.get("/api/home/festivals").status_code, 200)

    def test_service_data_requires_membership(self):
        paths = ["/api/festivals", "/api/festivals/FEST_A/summary", "/api/reviews",
                 "/api/festivals/FEST_A/reviews", "/api/festivals/FEST_A/terms",
                 "/api/festivals/FEST_A/terms/reviews?term=좋아", "/api/analytics/timing",
                 "/api/analytics/timing/reviews?kind=month&value=5", "/api/analytics/seasons",
                 "/api/projects", "/api/projects/PRJ_A/compare"]
        for path in paths:
            for headers in ({}, {"Authorization": "Bearer invalid-token"}):
                with self.subTest(path=path, authenticated=bool(headers)):
                    response = self.client.get(path, headers=headers)
                    self.assertEqual(response.status_code, 401)
                    self.assertFalse(response.get_json()["ok"])
        self.assertEqual(self.client.get("/api/auth/oauth/providers").status_code, 200)

    def test_review_list_includes_highlights_without_separate_post(self):
        # Real UTF-16 offsets, both colors and preserved stored labels/scores.
        text = "🍜 맛있었지만 주차 혼잡 때문에 불편했어요."
        DB.reviews[0]["content"] = text
        DB.reviews[0]["sentiment"] = "긍정"  # deliberately different from the live score
        DB.reviews[0]["sentiment_score"] = 1
        for path in ("/api/reviews", "/api/festivals/FEST_A/reviews"):
            with self.subTest(path=path):
                response = self.client.get(path + "?limit=100", headers=self.headers_a)
                self.assertEqual(response.status_code, 200)
                row = next(r for r in response.get_json()["data"] if r["review_id"] == "REV_01")
                self.assertEqual(row["sentiment"], "긍정")
                self.assertEqual(row["sentiment_score"], 1)
                self.assertLess(row["analysis_score"], 0)
                self.assertTrue(row["highlight_analysis_version"])
                self.assertEqual({h["polarity"] for h in row["highlights"]}, {"긍정", "부정"})
                for h in row["highlights"]:
                    self.assertEqual(text.encode("utf-16-le")[h["start"]*2:h["end"]*2].decode("utf-16-le"), h["text"])
        self.assertNotIn("highlights", DB.reviews[0])

    def test_free_review_limit_cannot_be_bypassed_with_offset(self):
        for path in ("/api/reviews", "/api/festivals/FEST_A/reviews"):
            with self.subTest(path=path):
                response = self.client.get(path + "?limit=100&offset=20", headers=self.headers_b)
                self.assertEqual(response.status_code, 200)
                data = response.get_json()
                self.assertTrue(data["authenticated"])
                self.assertTrue(data["review_limited"])
                self.assertEqual(data["offset"], 0)
                self.assertEqual(data["limit"], 10)
                self.assertLessEqual(len(data["data"]), 10)
                self.assertEqual(data["accessible_total"], min(data["total"], 10))


if __name__ == "__main__":
    unittest.main(verbosity=2)
