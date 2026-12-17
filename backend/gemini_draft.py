"""Server-only Gemini transport. Never log API keys or provider error bodies."""
import json
import re
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError


def generate(api_key, model, system, prompt, draft_type):
    if not api_key:
        return None, "GEMINI_API_KEY가 설정되지 않았습니다. 백엔드 .env를 확인해 주세요."
    if not re.fullmatch(r"gemini-[a-zA-Z0-9.\-]+", model):
        return None, "GEMINI_MODEL 설정을 확인해 주세요."
    payload = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"maxOutputTokens": 8192, "responseMimeType": "application/json",
                             "responseJsonSchema": draft_type.model_json_schema()},
    }
    req = Request("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent",
                  data=json.dumps(payload, ensure_ascii=False).encode("utf-8"), method="POST",
                  headers={"Content-Type": "application/json", "x-goog-api-key": api_key})
    try:
        with urlopen(req, timeout=100) as response:
            body = json.load(response)
    except HTTPError as exc:
        code = exc.code
        exc.close()
        messages = {400: "Gemini 요청 설정 또는 API 키를 확인해 주세요.",
                    401: "Gemini API 키 인증에 실패했습니다.",
                    403: "Gemini API 키의 사용 권한과 프로젝트 설정을 확인해 주세요.",
                    404: "Gemini 모델을 사용할 수 없습니다. GEMINI_MODEL을 확인해 주세요.",
                    429: "Gemini 이용 한도를 초과했습니다. 할당량을 확인한 후 다시 시도해 주세요."}
        return None, messages.get(code, "Gemini 서비스 오류입니다. 잠시 후 다시 시도해 주세요.")
    except (TimeoutError, URLError, OSError):
        return None, "Gemini 연결이 지연되거나 실패했습니다. 잠시 후 다시 시도해 주세요."
    except (ValueError, TypeError):
        return None, "Gemini 응답을 읽을 수 없습니다. 다시 시도해 주세요."
    try:
        candidate = body["candidates"][0]
        if candidate.get("finishReason") != "STOP":
            return None, "Gemini 초안 생성이 완료되지 않았습니다. 다시 시도해 주세요."
        text = "".join(part.get("text", "") for part in candidate["content"]["parts"] if not part.get("thought"))
        return draft_type.model_validate_json(text), None
    except (KeyError, IndexError, ValueError, TypeError):
        return None, "Gemini 초안 응답 형식이 올바르지 않거나 요청이 차단되었습니다."
