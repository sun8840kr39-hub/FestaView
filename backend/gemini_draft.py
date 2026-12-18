"""Server-only Gemini transport. Never log API keys or provider error bodies."""
import json
import logging
import re
import time
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError


logger = logging.getLogger(__name__)

RETRYABLE_HTTP_CODES = frozenset({500, 502, 503, 504})
MAX_ATTEMPTS = 3
RETRY_BACKOFF_SECONDS = (1.0, 2.0)

HTTP_ERROR_MESSAGES = {
    400: "Gemini 요청 설정 또는 API 키를 확인해 주세요.",
    401: "Gemini API 키 인증에 실패했습니다.",
    403: "Gemini API 키의 사용 권한과 프로젝트 설정을 확인해 주세요.",
    404: "Gemini 모델을 사용할 수 없습니다. GEMINI_MODEL을 확인해 주세요.",
    429: "Gemini 이용 한도를 초과했습니다. 할당량을 확인한 후 다시 시도해 주세요.",
}


def _classify_http_error(code):
    if code in RETRYABLE_HTTP_CODES:
        return "transient_server_error"
    if code == 429:
        return "rate_limit"
    if code in (401, 403):
        return "auth_error"
    if code == 404:
        return "model_not_found"
    if code == 400:
        return "bad_request"
    return "http_error"


def generate(api_key, model, system, prompt, draft_type):
    if not api_key:
        return None, "GEMINI_API_KEY가 설정되지 않았습니다. 백엔드 .env를 확인해 주세요."
    if not re.fullmatch(r"gemini-[a-zA-Z0-9.\-]+", model):
        return None, "GEMINI_MODEL 설정을 확인해 주세요."

    payload = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "maxOutputTokens": 8192,
            "responseMimeType": "application/json",
            "responseJsonSchema": draft_type.model_json_schema(),
        },
    }
    encoded_payload = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent"

    body = None
    for attempt in range(1, MAX_ATTEMPTS + 1):
        req = Request(
            url,
            data=encoded_payload,
            method="POST",
            headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
        )
        try:
            with urlopen(req, timeout=100) as response:
                body = json.load(response)
            break
        except HTTPError as exc:
            code = exc.code
            exc.close()
            error_type = _classify_http_error(code)
            logger.warning(
                "Gemini API HTTPError: model=%s status=%s error_type=%s attempt=%s/%s",
                model,
                code,
                error_type,
                attempt,
                MAX_ATTEMPTS,
            )
            if code in RETRYABLE_HTTP_CODES and attempt < MAX_ATTEMPTS:
                delay = RETRY_BACKOFF_SECONDS[min(attempt - 1, len(RETRY_BACKOFF_SECONDS) - 1)]
                time.sleep(delay)
                continue
            return None, HTTP_ERROR_MESSAGES.get(
                code, "Gemini 서비스 오류입니다. 잠시 후 다시 시도해 주세요."
            )
        except (TimeoutError, URLError, OSError) as exc:
            error_type = type(exc).__name__
            logger.warning(
                "Gemini API network error: model=%s status=none error_type=%s attempt=%s/%s",
                model,
                error_type,
                attempt,
                MAX_ATTEMPTS,
            )
            if attempt < MAX_ATTEMPTS:
                delay = RETRY_BACKOFF_SECONDS[min(attempt - 1, len(RETRY_BACKOFF_SECONDS) - 1)]
                time.sleep(delay)
                continue
            return None, "Gemini 연결이 지연되거나 실패했습니다. 잠시 후 다시 시도해 주세요."
        except (ValueError, TypeError) as exc:
            logger.warning(
                "Gemini API response decode error: model=%s status=200 error_type=%s",
                model,
                type(exc).__name__,
            )
            return None, "Gemini 응답을 읽을 수 없습니다. 다시 시도해 주세요."

    try:
        candidate = body["candidates"][0]
        finish_reason = candidate.get("finishReason")
        if finish_reason != "STOP":
            logger.warning(
                "Gemini API incomplete finish: model=%s status=200 error_type=incomplete_finish finish_reason=%s",
                model,
                finish_reason,
            )
            return None, "Gemini 초안 생성이 완료되지 않았습니다. 다시 시도해 주세요."
        text = "".join(
            part.get("text", "")
            for part in candidate["content"]["parts"]
            if not part.get("thought")
        )
        return draft_type.model_validate_json(text), None
    except (KeyError, IndexError, ValueError, TypeError) as exc:
        logger.warning(
            "Gemini API schema validation error: model=%s status=200 error_type=%s",
            model,
            type(exc).__name__,
        )
        return None, "Gemini 초안 응답 형식이 올바르지 않거나 요청이 차단되었습니다."
