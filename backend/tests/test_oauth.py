import os
os.environ.setdefault("SECRET_KEY", "local-unit-test-key-not-for-deployment")
"""Unit tests for Google, Kakao, and Naver OAuth 2.0 blueprint (backend/oauth.py)."""
import sys
import unittest
from contextlib import contextmanager
from pathlib import Path
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import app as backend
import oauth as oauth_mod


class FakeUsersCursor:
    def __init__(self, store):
        self.store = store
        self.rows = []

    def execute(self, sql, params=()):
        s = " ".join(sql.split())
        self.rows = []
        if s.startswith("SELECT * FROM users WHERE email = %s"):
            u = next((v for v in self.store.values() if v["email"] == params[0]), None)
            self.rows = [dict(u)] if u else []
        elif s.startswith("SELECT * FROM users WHERE user_id = %s"):
            u = self.store.get(params[0])
            self.rows = [dict(u)] if u else []
        elif s.startswith("INSERT INTO users"):
            uid, email, name, provider = params
            self.store[uid] = {
                "user_id": uid,
                "email": email,
                "password_hash": None,
                "name": name,
                "org_name": None,
                "org_type": None,
                "plan_type": "FREE",
                "auth_provider": provider,
                "created_at": "2026-12-11 15:15:00",
            }

    def fetchone(self):
        return self.rows[0] if self.rows else None

    def fetchall(self):
        return self.rows


class OAuthTests(unittest.TestCase):
    def setUp(self):
        self.users = {}
        self.seq = 100
        self.client = backend.app.test_client()

        @contextmanager
        def fake_cursor(commit=False):
            yield FakeUsersCursor(self.users)

        def fake_next_id(cur, table, col, prefix, width):
            self.seq += 1
            return f"{prefix}{self.seq:0{width}d}"

        # Patch module-level references captured by register_oauth closure via blueprint reload or app patch
        # Since register_oauth captures get_cursor directly at import time, test via isolated Flask app!
        from flask import Flask
        self.test_app = Flask(__name__)
        self.test_app.config["SECRET_KEY"] = backend.app.config["SECRET_KEY"]
        oauth_mod.register_oauth(
            self.test_app, fake_cursor, fake_next_id, backend._public_user, backend._issue_token, backend.TOKEN_MAX_AGE
        )
        self.oauth_client = self.test_app.test_client()

    def test_providers_endpoint_and_unconfigured_503(self):
        clean_env = {
            "GOOGLE_CLIENT_ID": "", "GOOGLE_CLIENT_SECRET": "",
            "KAKAO_CLIENT_ID": "", "KAKAO_CLIENT_SECRET": "",
            "NAVER_CLIENT_ID": "", "NAVER_CLIENT_SECRET": "",
        }
        with patch.dict(os.environ, clean_env, clear=False):
            res = self.oauth_client.get("/api/auth/oauth/providers")
            self.assertEqual(res.status_code, 200)
            providers = res.get_json()["providers"]
            for p in ("google", "kakao", "naver"):
                self.assertFalse(providers[p]["enabled"])
                login_res = self.oauth_client.get(f"/api/auth/oauth/{p}/login")
                self.assertEqual(login_res.status_code, 503)

    def test_unknown_provider_404(self):
        self.assertEqual(self.oauth_client.get("/api/auth/oauth/github/login").status_code, 404)
        self.assertEqual(self.oauth_client.get("/api/auth/oauth/github/callback").status_code, 404)

    def test_login_redirect_and_invalid_state_rejected(self):
        env = {"KAKAO_CLIENT_ID": "kakao-test-id", "FRONTEND_OAUTH_REDIRECT_URL": ""}
        with patch.dict(os.environ, env, clear=False):
            res = self.oauth_client.get("/api/auth/oauth/kakao/login")
            self.assertEqual(res.status_code, 302)
            loc = res.headers["Location"]
            self.assertTrue(loc.startswith("https://kauth.kakao.com/oauth/authorize?"))
            qs = parse_qs(urlparse(loc).query)
            self.assertEqual(qs["client_id"][0], "kakao-test-id")
            self.assertIn("state", qs)

            # Tampered state -> 400
            bad = self.oauth_client.get("/api/auth/oauth/kakao/callback?code=abc&state=tampered")
            self.assertEqual(bad.status_code, 400)

    def test_callback_google_kakao_naver_signup_and_relogin(self):
        env = {
            "GOOGLE_CLIENT_ID": "g-id", "GOOGLE_CLIENT_SECRET": "g-sec",
            "KAKAO_CLIENT_ID": "k-id", "KAKAO_CLIENT_SECRET": "",
            "NAVER_CLIENT_ID": "n-id", "NAVER_CLIENT_SECRET": "n-sec",
            "FRONTEND_OAUTH_REDIRECT_URL": "",
        }
        cases = [
            ("google", {"provider_uid": "g-123", "email": "g@example.com", "name": "구글유저"}, "GOOGLE"),
            ("kakao", {"provider_uid": "k-456", "email": "kakao_k-456@oauth.festaview.local", "name": "카카오유저"}, "KAKAO"),
            ("naver", {"provider_uid": "n-789", "email": "n@example.com", "name": "네이버유저"}, "NAVER"),
        ]
        with patch.dict(os.environ, env, clear=False):
            for provider, fake_profile, expected_db_provider in cases:
                with self.subTest(provider=provider):
                    login_res = self.oauth_client.get(f"/api/auth/oauth/{provider}/login?mode=json")
                    self.assertEqual(login_res.status_code, 200)
                    state = parse_qs(urlparse(login_res.get_json()["authorize_url"]).query)["state"][0]

                    with patch.object(oauth_mod, "exchange_code_for_profile", return_value=fake_profile):
                        cb1 = self.oauth_client.get(f"/api/auth/oauth/{provider}/callback?code=ok&state={state}")
                        self.assertEqual(cb1.status_code, 200)
                        body1 = cb1.get_json()
                        self.assertTrue(body1["ok"])
                        self.assertTrue(body1["is_new_user"])
                        self.assertEqual(body1["user"]["auth_provider"], expected_db_provider)
                        self.assertNotIn("password_hash", body1["user"])
                        self.assertTrue(body1["token"])

                        # Re-login with same social account -> is_new_user=False, same user_id
                        login_res2 = self.oauth_client.get(f"/api/auth/oauth/{provider}/login?mode=json")
                        state2 = parse_qs(urlparse(login_res2.get_json()["authorize_url"]).query)["state"][0]
                        cb2 = self.oauth_client.get(f"/api/auth/oauth/{provider}/callback?code=ok2&state={state2}")
                        self.assertEqual(cb2.status_code, 200)
                        body2 = cb2.get_json()
                        self.assertFalse(body2["is_new_user"])
                        self.assertEqual(body2["user"]["user_id"], body1["user"]["user_id"])

    def test_callback_frontend_fragment_redirect(self):
        env = {
            "KAKAO_CLIENT_ID": "k-id",
            "FRONTEND_OAUTH_REDIRECT_URL": "http://127.0.0.1:5173/auth/login",
        }
        fake_profile = {"provider_uid": "k-999", "email": "k999@example.com", "name": "프론트유저"}
        with patch.dict(os.environ, env, clear=False):
            login_res = self.oauth_client.get("/api/auth/oauth/kakao/login?mode=json")
            state = parse_qs(urlparse(login_res.get_json()["authorize_url"]).query)["state"][0]
            with patch.object(oauth_mod, "exchange_code_for_profile", return_value=fake_profile):
                cb = self.oauth_client.get(f"/api/auth/oauth/kakao/callback?code=ok&state={state}")
                self.assertEqual(cb.status_code, 302)
                parsed = urlparse(cb.headers["Location"])
                self.assertEqual(parsed.path, "/auth/login")
                self.assertEqual(parsed.query, "")  # 토큰은 쿼리가 아닌 fragment(#)로만 전달
                frag = parse_qs(parsed.fragment)
                self.assertIn("token", frag)
                self.assertEqual(frag["provider"][0], "kakao")

    def test_callback_failures_return_to_frontend(self):
        env = {"NAVER_CLIENT_ID": "n-id", "NAVER_CLIENT_SECRET": "n-sec", "FRONTEND_OAUTH_REDIRECT_URL": ""}
        login_url = "/api/auth/oauth/naver/login?mode=json&next=http://localhost:5173/auth/login?oauth_flow=f1"
        callback = "/api/auth/oauth/naver/callback"

        def check(res, reason):
            self.assertEqual(res.status_code, 302)
            parsed = urlparse(res.headers["Location"])
            self.assertEqual((parsed.netloc, parsed.path, parsed.query), ("localhost:5173", "/auth/login", "oauth_flow=f1"))
            self.assertEqual(parse_qs(parsed.fragment), {"oauth_error": [reason], "provider": ["naver"]})

        with patch.dict(os.environ, env, clear=False):
            state = parse_qs(urlparse(self.oauth_client.get(login_url).get_json()["authorize_url"]).query)["state"][0]
            check(self.oauth_client.get(f"{callback}?error=access_denied&state={state}"), "cancelled")
            with patch.object(oauth_mod, "exchange_code_for_profile", side_effect=RuntimeError("secret detail")):
                check(self.oauth_client.get(f"{callback}?code=x&state={state}"), "failed")
            with patch.object(oauth_mod, "OAUTH_STATE_MAX_AGE", -1):
                check(self.oauth_client.get(f"{callback}?code=x&state={state}"), "expired")
            # 서명이 깨진 state로는 어디로도 이동시키지 않음
            self.assertEqual(self.oauth_client.get(f"{callback}?error=access_denied&state=tampered").status_code, 400)

    def test_callback_errors_redirect_to_frontend(self):
        """취소·교환 실패는 JSON 화면 대신 프론트로 #oauth_error= 를 돌려보낸다."""
        env = {"NAVER_CLIENT_ID": "n-id", "NAVER_CLIENT_SECRET": "n-sec", "FRONTEND_OAUTH_REDIRECT_URL": ""}
        nxt = "http://localhost:5173/auth/login?oauth_flow=abc"
        with patch.dict(os.environ, env, clear=False):
            login_res = self.oauth_client.get("/api/auth/oauth/naver/login?mode=json&next=" + nxt.replace("?", "%3F").replace("=", "%3D"))
            state = parse_qs(urlparse(login_res.get_json()["authorize_url"]).query)["state"][0]

            cancel = self.oauth_client.get(f"/api/auth/oauth/naver/callback?error=access_denied&state={state}")
            self.assertEqual(cancel.status_code, 302)
            loc = urlparse(cancel.headers["Location"])
            self.assertEqual((loc.netloc, loc.path, loc.query), ("localhost:5173", "/auth/login", "oauth_flow=abc"))
            frag = parse_qs(loc.fragment)
            self.assertNotIn("token", frag)
            self.assertEqual(frag["oauth_error"][0], "cancelled")
            self.assertEqual(frag["provider"][0], "naver")

            with patch.object(oauth_mod, "exchange_code_for_profile", side_effect=RuntimeError("HTTP 401: secret")):
                failed = self.oauth_client.get(f"/api/auth/oauth/naver/callback?code=x&state={state}")
            self.assertEqual(failed.status_code, 302)
            msg = parse_qs(urlparse(failed.headers["Location"]).fragment)["oauth_error"][0]
            self.assertNotIn("secret", msg)  # 제공자 원문 오류는 로그에만 남김

            # state가 없거나 위조되면 돌려보낼 곳을 믿을 수 없으므로 JSON 400 유지
            self.assertEqual(self.oauth_client.get("/api/auth/oauth/naver/callback?error=access_denied").status_code, 400)

    def test_normalize_profile_without_email_kakao(self):
        prof = oauth_mod._normalize_profile("kakao", {"id": 12345, "properties": {"nickname": "홍길동"}})
        self.assertEqual(prof["email"], "kakao_12345@oauth.festaview.local")
        self.assertEqual(prof["name"], "홍길동")


if __name__ == "__main__":
    unittest.main(verbosity=2)
