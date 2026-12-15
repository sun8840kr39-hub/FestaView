import os
os.environ.setdefault("SECRET_KEY", "local-unit-test-key-not-for-deployment")
"""직접 입력 자료의 운영 항목 분류(_classify_text) 테스트."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import app

KEYWORDS = {k: list(v) * 2 for k, v in app.CATEGORY_HINTS.items()}


class ClassifyTextTest(unittest.TestCase):
    def test_one_paragraph_is_split_by_numbered_items(self):
        text = ("1. 주차 운영: 임시주차장 2개소를 운영하고 셔틀버스를 20분 간격으로 배차한다. "
                "2. 대기 동선: 체험 부스 앞에 대기 줄 안내 요원을 배치한다. "
                "3. 먹거리: 푸드트럭 10대를 배치한다.")
        groups = app._classify_text(text, KEYWORDS)
        self.assertEqual(set(groups), {"CAT_PARKING", "CAT_WAIT", "CAT_FOOD"})
        self.assertNotIn("푸드트럭", groups["CAT_WAIT"])

    def test_sentences_in_one_line_are_split(self):
        groups = app._classify_text("셔틀버스를 증차한다. 먹거리 가격을 사전에 공개한다.", KEYWORDS)
        self.assertIn("셔틀", groups["CAT_PARKING"])
        self.assertIn("가격", groups["CAT_FOOD"])

    def test_heading_scope_still_applies(self):
        text = "3. 체험 부스 및 대기 동선 관리 (CAT_WAIT / CAT_BOOTH)\n부스 앞 대기 줄을 정리한다."
        groups = app._classify_text(text, KEYWORDS)
        self.assertIn("부스 앞 대기 줄을 정리한다.", groups["CAT_WAIT"])
        self.assertNotIn("CAT_PARKING", groups)

    def test_decimal_numbers_are_not_split(self):
        self.assertEqual(app._split_segments("셔틀 2.5km 구간 1.5배 증차"), ["셔틀 2.5km 구간 1.5배 증차"])


if __name__ == "__main__":
    unittest.main()
