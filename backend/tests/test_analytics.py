import os
os.environ.setdefault("SECRET_KEY", "local-unit-test-key-not-for-deployment")
"""Unit tests for backend/analytics.py (false-positive guards, JS UTF-16 highlights, word-cloud terms API)."""
import sys
import unittest
from contextlib import contextmanager
from pathlib import Path

from flask import Flask

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import analytics as an


def js_utf16_slice(text: str, start: int, end: int) -> str:
    """JavaScript String.prototype.slice(start, end)와 동일한 UTF-16 code unit 슬라이싱."""
    raw = text.encode("utf-16-le")
    return raw[start * 2:end * 2].decode("utf-16-le")


SAMPLE_REVIEWS = [
    {
        "review_id": "REV_01",
        "festival_id": "FEST_A",
        "category_id": "CAT_PARKING",
        "category_name": "주차",
        "tag_id": "TAG_PARK_JAM",
        "tag_name": "혼잡",
        "sentiment": "부정",
        "source": "네이버 블로그",
        "content": "주차장이 정말 불편하고 진입로도 불편했어요.",
        "created_at": "2026-12-10",
    },
    {
        "review_id": "REV_02",
        "festival_id": "FEST_A",
        "category_id": "CAT_PARKING",
        "category_name": "주차",
        "tag_id": "TAG_PARK_SPACE",
        "tag_name": "공간 부족",
        "sentiment": "긍정",
        "source": "네이버 블로그",
        "content": "셔틀이 잘 되어 있어서 주차가 불편하지 않았어요.",
        "created_at": "2026-12-10",
    },
    {
        "review_id": "REV_03",
        "festival_id": "FEST_A",
        "category_id": "CAT_FOOD",
        "category_name": "먹거리",
        "tag_id": "TAG_FOOD_QUALITY",
        "tag_name": "맛/위생",
        "sentiment": "긍정",
        "source": "네이버 블로그",
        "content": "🍜 시간대별로 체험이 다양하고 곶감도 사고 쌀국수가 맛있었어요!",
        "created_at": "2026-12-09",
    },
    {
        "review_id": "REV_04",
        "festival_id": "FEST_A",
        "category_id": "CAT_BOOTH",
        "category_name": "부스",
        "tag_id": "TAG_BOOTH_PROG",
        "tag_name": "프로그램",
        "sentiment": "부정",
        "source": "네이버 블로그",
        "content": "부스 구성이 별로였고 안내가 부족했습니다.",
        "created_at": None,
    },
]


class FakeAnalyticsCursor:
    def __init__(self):
        self.rows = []

    def execute(self, sql, params=()):
        s = " ".join(sql.split())
        self.rows = []
        if s.startswith("SELECT festival_id, name, region"):
            if params[0] in ("FEST_A", "FST_REAL_DY_01"):
                self.rows = [{"festival_id": params[0], "name": "검증 축제", "region": "상주", "analysis_period": "2025~2026"}]
        elif s.startswith("SELECT category_id, category_name FROM categories"):
            self.rows = [
                {"category_id": "CAT_PARKING", "category_name": "주차"},
                {"category_id": "CAT_FOOD", "category_name": "먹거리"},
                {"category_id": "CAT_BOOTH", "category_name": "부스"},
            ]
        elif "FROM reviews r JOIN festivals f" in s:
            self.rows = [
                {"festival_id": "FST_REAL_DY_01", "festival_name": "담양대나무축제", "category_id": "CAT_PARKING", "sentiment": "부정", "created_at": "2025-05-05"},
                {"festival_id": "FST_DEMO_03", "festival_name": "솔바람 해변 로컬 미식 대전", "category_id": "CAT_FOOD", "sentiment": "긍정", "created_at": "2025-08-01"},
                {"festival_id": "FST_REAL_02", "festival_name": "상주이야기축제", "category_id": "CAT_BOOTH", "sentiment": "긍정", "created_at": "2025-09-20"},
                {"festival_id": "FST_REAL_01", "festival_name": "상주곶감축제", "category_id": "CAT_PARKING", "sentiment": "부정", "created_at": "2026-01-15"},
                {"festival_id": "FST_REAL_DY_01", "festival_name": "담양대나무축제", "category_id": "CAT_BOOTH", "sentiment": "긍정", "created_at": None},
            ]
        elif "FROM reviews r" in s:
            if params[0] == "FST_REAL_DY_01":
                self.rows = [
                    {"review_id": "D1", "year": 2025, "sentiment": "긍정", "content": "어린이날 오전에 방문했는데 좋았어요.", "created_at": "2025-05-05"},
                    {"review_id": "D2", "year": 2025, "sentiment": "부정", "content": "비가 와서 야간에 주차가 불편했어요.", "created_at": "2025-05-15"},
                    {"review_id": "D3", "year": 2025, "sentiment": "긍정", "content": "사전 안내가 잘 되어 있어요.", "created_at": "2025-04-20"},
                    {"review_id": "D4", "year": 2025, "sentiment": "부정", "content": "날짜 없는 후기예요.", "created_at": None},
                ]
            else:
                self.rows = [dict(r) for r in SAMPLE_REVIEWS if r["festival_id"] == params[0]]

    def fetchone(self):
        return self.rows[0] if self.rows else None

    def fetchall(self):
        return self.rows


class AnalyticsTests(unittest.TestCase):
    def setUp(self):
        self.app = Flask(__name__)

        @contextmanager
        def fake_cursor(commit=False):
            yield FakeAnalyticsCursor()

        self.authed = False
        an.register_analytics(self.app, fake_cursor, lambda: ("USER_1" if self.authed else None), guest_review_limit=10)
        self.client = self.app.test_client()

    def test_false_positive_guards(self):
        # 오매칭이 차단되어야 하는 문장들
        clean_cases = [
            "시간대별로 공연이 열리고 지역별로 특산물이 있어요.",
            "곶감도 사고 기념품도 사고싶어요.",
            "행정체계와 축제 정체성을 잘 살렸습니다.",
            "입장료가 없어서 가족 모두 부담 없이 즐겼어요.",
        ]
        for text in clean_cases:
            with self.subTest(text=text):
                res = an.analyze_sentence(text)
                neg_terms = [h["term"] for h in res["highlights"] if h["polarity"] == "부정"]
                self.assertEqual(neg_terms, [])

        # 진짜 부정 표현은 정확히 매칭되어야 함
        real_neg = an.analyze_sentence("음식이 별로였고 도로 정체 때문에 접촉사고 위험이 컸어요.")
        neg_terms = {h["term"] for h in real_neg["highlights"] if h["polarity"] == "부정"}
        self.assertTrue({"별로", "정체", "사고", "위험"}.issubset(neg_terms))

    def test_context_false_positives_v13(self):
        # 실제 후기에서 확인된 문맥 오분류: 부정 표현이 잡히면 안 됨
        clean_cases = [
            "공물이 상주에 매겨져 사고파는 폐단이 크다고 적었습니다.",
            "공지 2026 상주곶감축제 곶감사고 ~ 간식 먹자!",
            "돌아보고 다시 와서 사고, 밥 먹고 들어와서 또 사고",
            "워낙 큰규모행사고 볼거리고 넘치다보니",
            "🎈 아이들이 기다리던 에어바운스!",
            "다양한 프로그램이 여러분을 기다리고 있어요.",
            "구입 후 냉동 보관하면 오래 두고 먹을 수 있어요.",
            "상주 곶감은 얼마나 오래되었나요.",
            "품절 없는 축제 · 감으로 노는 축제",
            "인기 곶감은 오전 중 품절 가능성 있어요.",
            "아이들이 지루할 틈이 없습니다.",
            "사실상 죽녹원 무료 입장이나 다름없어요!",
            "국수를 즐기는 낭만을 놓칠 수 없습니다.",
            "특산품이든 바가지가 전혀 없다는 점이었어요.",
            "쓰레기 하나가 없습니다.",
            "주차장이 많아서 크게 불편함은 없었어요.",
            "입장료와 주차장 위치는 소개문에 없어요.",
            "상주시 누리집에는 입장료 안내가 없습니다.",
            "입장료 상주시 누리집에 안내 없음 — 출발 전 확인",
            "입장 마감 18:00 이처럼 정해져 있어요.",
            "사전접수는 4월 24일 마감, 퍼레이드도 있어요.",
            "혼잡도 분석 5월 3일~5일",
            "가족이 덜 힘들게 도는 죽녹원 동선",
            "공연만 보고 가기엔 아쉬울 정도로 다채로운 프로그램",
        ]
        for text in clean_cases:
            with self.subTest(text=text):
                res = an.analyze_sentence(text)
                neg_terms = [h["term"] for h in res["highlights"] if h["polarity"] == "부정"]
                self.assertEqual(neg_terms, [])

        # 실제 불만은 그대로 부정이어야 함
        real_cases = {
            "사람들이 많아서 기다리는 줄이 많아 한시간 넘게 서 있었어요.": "기다리",
            "추운 날씨에 꽤나 오래 기다렸다는 거고": "오래",
            "남편이 기다리느라 고생했어요.": "기다리",
            "행사장 주변 도로에는 주차를 할 수 없습니다.": "없습니다",
            "5시30분 마감 35분에 도착해서 짤렸어요.": "마감",
            "축제 기간에는 주차 공간이 매우 부족하고 혼잡 합니다!": "혼잡",
            "안전사고가 날 뻔했어요.": "사고",
            "현장에 안내 없어서 한참 헤맸어요.": "안내 없",
        }
        for text, term in real_cases.items():
            with self.subTest(text=text):
                res = an.analyze_sentence(text)
                neg_terms = {h["term"] for h in res["highlights"] if h["polarity"] == "부정"}
                self.assertIn(term, neg_terms)
                self.assertEqual(res["sentiment"], "부정")

        # 새 이중부정 반전
        self.assertEqual(an.analyze_sentence("가는 길, 어렵지 않아요!")["sentiment"], "긍정")

    def test_js_utf16_emoji_offsets_exact(self):
        # 4바이트 이모지(🍜 = UTF-16 length 2)가 앞에 있어도 JS slice가 정확히 일치해야 함
        text = "🍜 쌀국수가 맛있고, 🚶‍♂️ 대기줄이 불편했어요!"
        res = an.analyze_sentence(text)
        self.assertGreaterEqual(len(res["highlights"]), 2)
        for hl in res["highlights"]:
            self.assertEqual(js_utf16_slice(text, hl["start"], hl["end"]), hl["text"])

    def test_double_negation_and_guide_exception(self):
        # 띄어쓰기 포함 이중부정 -> 긍정, 내부 '복잡' 부정 미매칭
        dn = an.analyze_sentence("동선이 복잡 하지 않고 편했어요.")
        self.assertEqual(dn["sentiment"], "긍정")
        self.assertTrue(any(h["rule"] == "double_negation" and h["polarity"] == "긍정" for h in dn["highlights"]))
        self.assertFalse(any(h["polarity"] == "부정" for h in dn["highlights"]))

        # 안내 예외 -> 중립 0점
        guide = an.analyze_sentence("주말 피크 시간에는 주차장이 혼잡할 수 있습니다.")
        self.assertEqual(guide["sentiment"], "중립")
        self.assertEqual(guide["sentiment_score"], 0)
        self.assertEqual(guide["highlights"][0]["rule"], "guide_exception")

    def test_wordcloud_terms_deduplicates_per_sentence_and_separates_double_neg(self):
        res = self.client.get("/api/festivals/FEST_A/terms")
        self.assertEqual(res.status_code, 200)
        data = res.get_json()["data"]

        # REV_01에 '불편'이 2번 등장하지만 문장 수는 1건!
        neg_bulpyeon = [d for d in data if d["term"] == "불편" and d["polarity"] == "부정"]
        self.assertEqual(len(neg_bulpyeon), 1)
        self.assertEqual(neg_bulpyeon[0]["sentence_count"], 1)
        self.assertEqual(neg_bulpyeon[0]["review_ids"], ["REV_01"])

        # REV_02의 '불편하지 않'은 긍정(double_negation)으로 별도 분리!
        pos_dn = [d for d in data if d["term"] == "불편하지 않" and d["polarity"] == "긍정"]
        self.assertEqual(len(pos_dn), 1)
        self.assertEqual(pos_dn[0]["rule"], "double_negation")
        self.assertEqual(pos_dn[0]["review_ids"], ["REV_02"])

        # REV_03의 '시간대별로'는 오매칭 차단되어 '별로'가 REV_04(1건)만 집계되어야 함!
        byullo = [d for d in data if d["term"] == "별로"]
        self.assertEqual(len(byullo), 1)
        self.assertEqual(byullo[0]["review_ids"], ["REV_04"])

    def test_term_reviews_returns_highlights_and_post_helper(self):
        res = self.client.get("/api/festivals/FEST_A/terms/reviews?term=불편&polarity=부정")
        self.assertEqual(res.status_code, 200)
        body = res.get_json()
        self.assertEqual(body["total"], 1)
        row = body["data"][0]
        self.assertEqual(row["review_id"], "REV_01")
        self.assertEqual(len(row["highlights"]), 2)  # 한 문장 내 2번 등장 모두 하이라이트!

        # POST /api/analytics/highlights 배치 헬퍼 검증
        post_res = self.client.post("/api/analytics/highlights", json={"texts": ["🍜 맛있고 최고예요!"]})
        self.assertEqual(post_res.status_code, 200)
        self.assertEqual(post_res.get_json()["count"], 1)

    def test_festival_timing_event_comparison_and_signals(self):
        res = self.client.get("/api/festivals/FST_REAL_DY_01/timing")
        self.assertEqual(res.status_code, 200)
        body = res.get_json()
        self.assertEqual(body["meta"]["null_date_count"], 1)
        buckets = {b["bucket"]: b["total"] for b in body["event_period_comparison"]}
        self.assertEqual(buckets["개최 전"], 1)      # 2025-04-20
        self.assertEqual(buckets["개최 기간 중"], 1)  # 2025-05-05
        self.assertEqual(buckets["종료 직후"], 1)     # 2025-05-15
        self.assertEqual(buckets["날짜 미상"], 1)     # None

        # Context signals (어린이날 / 오전 / 야간 / 비가)
        day_map = {x["label"]: x["total"] for x in body["context_signals"]["day_type"]}
        time_map = {x["label"]: x["total"] for x in body["context_signals"]["time_of_day"]}
        weather_map = {x["label"]: x["total"] for x in body["context_signals"]["weather"]}
        self.assertEqual(day_map["주말·연휴·어린이날"], 1)
        self.assertEqual(time_map["오전"], 1)
        self.assertEqual(time_map["저녁·야간"], 1)
        self.assertEqual(weather_map["우천(비)"], 1)

    def test_seasonal_sentiment_post_date_and_event_basis(self):
        res = self.client.get("/api/analytics/seasons")
        self.assertEqual(res.status_code, 200)
        body = res.get_json()
        self.assertEqual(body["meta"]["null_date_excluded"], 1)
        seasons = {s["season"]: s["total"] for s in body["data"]}
        self.assertEqual(seasons, {"봄": 1, "여름": 1, "가을": 1, "겨울": 1})

        # basis=event includes null-date review using festival's event season (봄)
        ev_res = self.client.get("/api/analytics/seasons?basis=event")
        self.assertEqual(ev_res.status_code, 200)
        ev_seasons = {s["season"]: s["total"] for s in ev_res.get_json()["data"]}
        self.assertEqual(ev_seasons["봄"], 2)


if __name__ == "__main__":
    unittest.main(verbosity=2)
