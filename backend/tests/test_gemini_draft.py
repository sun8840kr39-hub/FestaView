import io
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from pydantic import BaseModel

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from gemini_draft import generate


class Draft(BaseModel):
    ai_draft: str


class GeminiTests(unittest.TestCase):
    def test_missing_key_does_not_call_network(self):
        with patch("gemini_draft.urlopen") as call:
            result, reason = generate("", "gemini-test", "rules", "evidence", Draft)
            self.assertIsNone(result)
            self.assertIn("GEMINI_API_KEY", reason)
            call.assert_not_called()

    def test_structured_request_and_response(self):
        body = {
            "candidates": [
                {"finishReason": "STOP", "content": {"parts": [{"text": json.dumps({"ai_draft": "행사 조건 반영"})}]}}
            ]
        }
        with patch("gemini_draft.urlopen", return_value=io.BytesIO(json.dumps(body).encode())) as call:
            draft, reason = generate("private-test-key", "gemini-test", "rules", "selected evidence", Draft)
        self.assertIsNone(reason)
        self.assertEqual(draft.ai_draft, "행사 조건 반영")
        req = call.call_args.args[0]
        self.assertNotIn("private-test-key", req.full_url)
        self.assertEqual(req.get_header("X-goog-api-key"), "private-test-key")
        payload = json.loads(req.data)
        self.assertEqual(payload["contents"][0]["parts"][0]["text"], "selected evidence")
        self.assertEqual(payload["systemInstruction"]["parts"][0]["text"], "rules")
        self.assertIn("responseJsonSchema", payload["generationConfig"])

    def test_errors_do_not_leak_provider_body(self):
        for code in [400, 401, 403, 404, 429, 500]:
            with (
                self.subTest(code=code),
                patch("gemini_draft.time.sleep"),
                patch(
                    "gemini_draft.urlopen",
                    side_effect=HTTPError("url", code, "private-key-detail", {}, None),
                ) as call,
                self.assertLogs("gemini_draft", level="WARNING") as cm,
            ):
                draft, reason = generate("super-secret-api-key", "gemini-test", "rules", "text", Draft)
                self.assertIsNone(draft)
                self.assertNotIn("private-key-detail", reason)
                self.assertNotIn("super-secret-api-key", reason)
                joined_logs = "\n".join(cm.output)
                self.assertIn(f"status={code}", joined_logs)
                self.assertIn("error_type=", joined_logs)
                self.assertNotIn("private-key-detail", joined_logs)
                self.assertNotIn("super-secret-api-key", joined_logs)
                expected_calls = 3 if code in (500, 502, 503, 504) else 1
                self.assertEqual(call.call_count, expected_calls)

    def test_transient_5xx_retries_and_succeeds(self):
        ok_body = {
            "candidates": [
                {"finishReason": "STOP", "content": {"parts": [{"text": json.dumps({"ai_draft": "재시도 성공 초안"})}]}}
            ]
        }
        effects = [
            HTTPError("url", 503, "overloaded-body", {}, None),
            HTTPError("url", 502, "bad-gateway-body", {}, None),
            io.BytesIO(json.dumps(ok_body).encode()),
        ]
        with (
            patch("gemini_draft.time.sleep") as sleep_mock,
            patch("gemini_draft.urlopen", side_effect=effects) as call,
            self.assertLogs("gemini_draft", level="WARNING") as cm,
        ):
            draft, reason = generate("secret-key", "gemini-3.5-flash-lite", "rules", "text", Draft)
        self.assertIsNone(reason)
        self.assertEqual(draft.ai_draft, "재시도 성공 초안")
        self.assertEqual(call.call_count, 3)
        self.assertEqual(sleep_mock.call_count, 2)
        joined_logs = "\n".join(cm.output)
        self.assertIn("status=503", joined_logs)
        self.assertIn("status=502", joined_logs)
        self.assertIn("error_type=transient_server_error", joined_logs)
        self.assertNotIn("secret-key", joined_logs)
        self.assertNotIn("overloaded-body", joined_logs)

    def test_transient_5xx_exhausts_retries_then_falls_back(self):
        for code in (500, 502, 503, 504):
            with (
                self.subTest(code=code),
                patch("gemini_draft.time.sleep") as sleep_mock,
                patch(
                    "gemini_draft.urlopen",
                    side_effect=HTTPError("url", code, "secret-body", {}, None),
                ) as call,
                self.assertLogs("gemini_draft", level="WARNING"),
            ):
                draft, reason = generate("secret-key", "gemini-3.5-flash-lite", "rules", "text", Draft)
                self.assertIsNone(draft)
                self.assertIn("Gemini 서비스 오류", reason)
                self.assertEqual(call.call_count, 3)
                self.assertEqual(sleep_mock.call_count, 2)

    def test_incomplete_or_invalid_output_is_not_success(self):
        for body in [
            {},
            {"candidates": [{"finishReason": "MAX_TOKENS"}]},
            {"candidates": [{"finishReason": "STOP", "content": {"parts": [{"text": "{}"}]}}]},
        ]:
            with (
                patch("gemini_draft.urlopen", return_value=io.BytesIO(json.dumps(body).encode())),
                self.assertLogs("gemini_draft", level="WARNING"),
            ):
                draft, reason = generate("key", "gemini-test", "rules", "text", Draft)
                self.assertIsNone(draft)
                self.assertTrue(reason)


if __name__ == "__main__":
    unittest.main()
