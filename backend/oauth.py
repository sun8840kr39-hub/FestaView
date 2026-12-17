"""구글 · 카카오 · 네이버 소셜 로그인(OAuth 2.0) Flask Blueprint.

app.py와 충돌을 최소화하기 위해 별도 모듈로 분리했다.
외부 패키지 추가 없이 Python 표준 라이브러리(urllib) + itsdangerous만 사용한다.

엔드포인트:
  - GET /api/auth/oauth/providers            : 소셜 로그인 활성화 현황 조회
  - GET /api/auth/oauth/<provider>/login     : 구글·카카오·네이버 인증 페이지 이동 (?mode=json 지원)
  - GET /api/auth/oauth/<provider>/callback  : 콜백 처리 -> users 자동 가입/조회 -> Bearer 토큰 발급
"""
import json
import os
import secrets
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen

import pymysql
from flask import Blueprint, current_app, jsonify, redirect, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

OAUTH_STATE_MAX_AGE = 600  # 10분

PROVIDERS = {
    "google": {
        "label": "Google",
        "db_provider": "GOOGLE",
        "client_id_env": "GOOGLE_CLIENT_ID",
        "client_secret_env": "GOOGLE_CLIENT_SECRET",
        "secret_required": True,
        "authorize_url": "https://accounts.google.com/o/oauth2/v2/auth",
        "token_url": "https://oauth2.googleapis.com/token",
        "userinfo_url": "https://openidconnect.googleapis.com/v1/userinfo",
        "scope": "openid email profile",
    },
    "kakao": {
        "label": "Kakao",
        "db_provider": "KAKAO",
        "client_id_env": "KAKAO_CLIENT_ID",
        "client_secret_env": "KAKAO_CLIENT_SECRET",
        "secret_required": False,  # 카카오는 보안 설정에서 Client Secret을 끄면 비워 둘 수 있음
        "authorize_url": "https://kauth.kakao.com/oauth/authorize",
        "token_url": "https://kauth.kakao.com/oauth/token",
        "userinfo_url": "https://kapi.kakao.com/v2/user/me",
        "scope": "profile_nickname",
    },
    "naver": {
        "label": "Naver",
        "db_provider": "NAVER",
        "client_id_env": "NAVER_CLIENT_ID",
        "client_secret_env": "NAVER_CLIENT_SECRET",
        "secret_required": True,
        "authorize_url": "https://nid.naver.com/oauth2.0/authorize",
        "token_url": "https://nid.naver.com/oauth2.0/token",
        "userinfo_url": "https://openapi.naver.com/v1/nid/me",
        "scope": "",
    },
}


def _state_serializer():
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="festaview-oauth-state")


def _provider_credentials(provider):
    cfg = PROVIDERS[provider]
    cid = (os.getenv(cfg["client_id_env"]) or "").strip()
    csec = (os.getenv(cfg["client_secret_env"]) or "").strip()
    enabled = bool(cid) and (bool(csec) or not cfg["secret_required"])
    return cid, csec, enabled


def _callback_url(provider):
    base = (os.getenv("OAUTH_CALLBACK_BASE_URL") or "").strip().rstrip("/")
    if not base:
        base = request.host_url.rstrip("/")
    return f"{base}/api/auth/oauth/{provider}/callback"


def _safe_frontend_redirect(candidate):
    """오픈 리다이렉트 방지: 허용된 http(s) 로컬/설정 프론트 주소만 허용한다."""
    url = (candidate or "").strip()
    if not url:
        return None
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return None
    configured = (os.getenv("FRONTEND_OAUTH_REDIRECT_URL") or "").strip()
    allowed_hosts = {"localhost", "127.0.0.1"}
    if configured:
        cp = urlparse(configured)
        if cp.hostname:
            allowed_hosts.add(cp.hostname)
    if parsed.hostname not in allowed_hosts:
        return None
    return url


def _http_json(url, method="GET", headers=None, form_data=None, timeout=10):
    req_headers = {"Accept": "application/json", **(headers or {})}
    data = None
    if form_data is not None:
        data = urlencode(form_data).encode("utf-8")
        req_headers.setdefault("Content-Type", "application/x-www-form-urlencoded;charset=utf-8")
    req = Request(url, data=data, headers=req_headers, method=method)
    try:
        with urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except HTTPError as e:
        body = e.read().decode("utf-8", errors="ignore")
        raise RuntimeError(f"OAuth 제공자 HTTP {e.code}: {body[:200]}") from e
    except (URLError, TimeoutError, json.JSONDecodeError) as e:
        raise RuntimeError(f"OAuth 제공자 통신 실패: {e}") from e


def exchange_code_for_profile(provider, code, state, redirect_uri):
    """인가 코드를 access_token으로 교환하고 표준 프로필 dict(provider_uid, email, name)를 반환한다."""
    cfg = PROVIDERS[provider]
    cid, csec, _ = _provider_credentials(provider)
    token_payload = {
        "grant_type": "authorization_code",
        "client_id": cid,
        "redirect_uri": redirect_uri,
        "code": code,
    }
    if csec:
        token_payload["client_secret"] = csec
    if provider == "naver":
        token_payload["state"] = state

    token_res = _http_json(cfg["token_url"], method="POST", form_data=token_payload)
    access_token = token_res.get("access_token")
    if not access_token:
        raise RuntimeError(f"access_token 발급 실패: {token_res.get('error_description') or token_res.get('error') or 'unknown'}")

    raw_user = _http_json(cfg["userinfo_url"], headers={"Authorization": f"Bearer {access_token}"})
    return _normalize_profile(provider, raw_user)


def _normalize_profile(provider, raw):
    if provider == "google":
        uid = str(raw.get("sub") or "").strip()
        email = (raw.get("email") or "").strip().lower()
        name = (raw.get("name") or raw.get("given_name") or "Google 사용자").strip()
    elif provider == "kakao":
        uid = str(raw.get("id") or "").strip()
        acc = raw.get("kakao_account") or {}
        prof = acc.get("profile") or raw.get("properties") or {}
        email = (acc.get("email") or "").strip().lower()
        name = (prof.get("nickname") or "카카오 사용자").strip()
    elif provider == "naver":
        resp = raw.get("response") or {}
        uid = str(resp.get("id") or "").strip()
        email = (resp.get("email") or "").strip().lower()
        name = (resp.get("name") or resp.get("nickname") or "네이버 사용자").strip()
    else:
        raise ValueError(f"지원하지 않는 provider: {provider}")

    if not uid:
        raise RuntimeError(f"{provider} 사용자 고유 ID를 확인할 수 없습니다")
    if not email:
        # 카카오 이메일 미동의 등 이메일이 없는 경우에도 동일 계정으로 재로그인되도록 결정적 이메일 생성
        email = f"{provider}_{uid}@oauth.festaview.local"
    return {
        "provider_uid": uid,
        "email": email[:100],
        "name": (name or f"{provider} 사용자")[:50],
    }


def register_oauth(app, get_cursor, next_id, public_user, issue_token, token_max_age):
    """app.py에 소셜 로그인 Blueprint를 등록한다."""
    bp = Blueprint("oauth", __name__, url_prefix="/api/auth/oauth")

    @bp.get("/providers")
    def list_oauth_providers():
        info = {}
        for key, cfg in PROVIDERS.items():
            _, _, enabled = _provider_credentials(key)
            info[key] = {
                "label": cfg["label"],
                "enabled": enabled,
                "login_url": f"/api/auth/oauth/{key}/login",
                "callback_url": _callback_url(key),
                "required_env": [cfg["client_id_env"]] + ([cfg["client_secret_env"]] if cfg["secret_required"] else []),
            }
        return jsonify({"ok": True, "providers": info})

    @bp.get("/<provider>/login")
    def oauth_login(provider):
        provider = provider.lower()
        if provider not in PROVIDERS:
            return jsonify({"ok": False, "error": f"지원하지 않는 소셜 로그인입니다: {provider}"}), 404
        cfg = PROVIDERS[provider]
        cid, _, enabled = _provider_credentials(provider)
        if not enabled:
            need = [cfg["client_id_env"]] + ([cfg["client_secret_env"]] if cfg["secret_required"] else [])
            return jsonify({
                "ok": False,
                "error": f"{cfg['label']} 로그인이 아직 설정되지 않았습니다(.env에 {', '.join(need)} 입력 필요)",
                "required_env": need,
            }), 503

        next_url = _safe_frontend_redirect(request.args.get("next") or os.getenv("FRONTEND_OAUTH_REDIRECT_URL"))
        state = _state_serializer().dumps({
            "provider": provider,
            "nonce": secrets.token_urlsafe(12),
            "next": next_url,
        })
        params = {
            "response_type": "code",
            "client_id": cid,
            "redirect_uri": _callback_url(provider),
            "state": state,
        }
        if cfg["scope"]:
            params["scope"] = cfg["scope"]
        authorize_url = f"{cfg['authorize_url']}?{urlencode(params)}"
        if request.args.get("mode") == "json":
            return jsonify({"ok": True, "provider": provider, "authorize_url": authorize_url})
        return redirect(authorize_url)

    @bp.get("/<provider>/callback")
    def oauth_callback(provider):
        provider = provider.lower()
        if provider not in PROVIDERS:
            return jsonify({"ok": False, "error": f"지원하지 않는 소셜 로그인입니다: {provider}"}), 404
        cfg = PROVIDERS[provider]
        _, _, enabled = _provider_credentials(provider)
        if not enabled:
            return jsonify({"ok": False, "error": f"{cfg['label']} 로그인이 설정되지 않았습니다"}), 503

        def fail(reason, message, status, next_candidate):
            # 서명이 확인된 state의 프론트 주소가 있으면 로그인 화면으로 돌려보낸다(상세 오류는 URL에 싣지 않음).
            target = _safe_frontend_redirect(next_candidate)
            if target and request.args.get("mode") != "json":
                current_app.logger.warning("OAuth %s callback failed (%s): %s", provider, reason, message)
                return redirect(f"{target}#{urlencode({'oauth_error': reason, 'provider': provider})}")
            return jsonify({"ok": False, "error": message}), status

        code = (request.args.get("code") or "").strip()
        raw_state = (request.args.get("state") or "").strip()
        provider_error = request.args.get("error")
        if provider_error:
            try:
                error_state = _state_serializer().loads(raw_state, max_age=OAUTH_STATE_MAX_AGE)
            except BadSignature:  # SignatureExpired 포함
                error_state = {}
            return fail(
                "cancelled" if provider_error == "access_denied" else "failed",
                f"{cfg['label']} 로그인 취소 또는 오류: {request.args.get('error_description') or provider_error}",
                400,
                error_state.get("next") if error_state.get("provider") == provider else None,
            )
        if not code or not raw_state:
            return jsonify({"ok": False, "error": "code와 state 파라미터가 필요합니다"}), 400

        try:
            state_data = _state_serializer().loads(raw_state, max_age=OAUTH_STATE_MAX_AGE)
        except SignatureExpired as e:
            # 만료됐어도 서명은 유효하므로 state에 담긴 주소를 사용할 수 있다.
            expired = _state_serializer().load_payload(e.payload)
            return fail("expired", "소셜 로그인 요청이 만료되었습니다. 다시 시도해 주세요", 400, expired.get("next"))
        except BadSignature:
            return jsonify({"ok": False, "error": "유효하지 않은 OAuth state 값입니다"}), 400

        if state_data.get("provider") != provider:
            return jsonify({"ok": False, "error": "OAuth provider와 state가 일치하지 않습니다"}), 400

        try:
            profile = exchange_code_for_profile(provider, code, raw_state, _callback_url(provider))
        except RuntimeError as e:
            return fail("failed", str(e), 502, state_data.get("next"))

        is_new_user = False
        with get_cursor(commit=True) as cur:
            cur.execute("SELECT * FROM users WHERE email = %s", (profile["email"],))
            user_row = cur.fetchone()
            if not user_row:
                is_new_user = True
                user_id = next_id(cur, "users", "user_id", "USER_", 4)
                try:
                    cur.execute(
                        """INSERT INTO users (user_id, email, password_hash, name, org_name, org_type, plan_type, auth_provider)
                           VALUES (%s, %s, NULL, %s, NULL, NULL, 'FREE', %s)""",
                        (user_id, profile["email"], profile["name"], cfg["db_provider"]),
                    )
                except pymysql.err.IntegrityError:
                    cur.execute("SELECT * FROM users WHERE email = %s", (profile["email"],))
                    user_row = cur.fetchone()
                    is_new_user = False
                if not user_row:
                    cur.execute("SELECT * FROM users WHERE user_id = %s", (user_id,))
                    user_row = cur.fetchone()

        user = public_user(user_row)
        token = issue_token(user["user_id"])

        next_url = _safe_frontend_redirect(state_data.get("next"))
        if next_url and request.args.get("mode") != "json":
            frag = urlencode({
                "token": token,
                "provider": provider,
                "user_id": user["user_id"],
                "is_new_user": "1" if is_new_user else "0",
            })
            return redirect(f"{next_url}#{frag}")

        return jsonify({
            "ok": True,
            "provider": provider,
            "is_new_user": is_new_user,
            "user": user,
            "token": token,
            "expires_in": token_max_age,
        })

    app.register_blueprint(bp)
