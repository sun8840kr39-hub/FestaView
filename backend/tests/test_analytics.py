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
            "담양 대나무축제가 여러분을 기다리고 있어요.",
            "오래된 거목과 오래 두고 먹을 수 있는 건시 선물세트입니다.",
            "그 구조의 독창성에 감탄하지 않을 수 없었습니다.",
            "오후 2시 이후 혼잡 예상됩니다.",
            # v1.4.1: '사다' 활용과 '품절 없는'
            "공물이 상주에 매겨져 곶감을 사고파는 폐단이 컸다.",
            "처음 맛보고 한 번 사고, 다시 와서 사고, 또 사고…",
            "곶감사고 ~ 간식 먹자! 소시지 사고용 지갑도 챙겼어요.",
            "워낙 큰규모행사고 볼거리가 넘쳤어요.",
            "올해도 큰 사고 없이 잘 마쳤습니다.",
            "'품절 없는 축제'를 내세웠고 품절 걱정 없이 샀어요.",
            # v1.4.2: 일반 문맥 예외
            "바가지요금 없었고 바가지 전혀 없는 담양!",
            "쓰레기 하나 없이 질서가 잘 지켜져요. 쓰레기는 지정된 곳에!",
            "밤에도 떠나기 아쉬울 정도로 볼거리가 가득하고 하루로는 부족한 축제예요.",
            "공연만 보고 가기엔 아쉬운 행사, 낮에만 보고 오기엔 아까운 프로그램.",
            "가족이 덜 힘들게 도는 동선, 덜 아쉬운 순서를 정리했어요.",
            "복잡한 일상과 복잡한 도심을 벗어나 쉬어 가세요.",
            "다리 불편한 부모님 모시고 갈 때 참고하세요.",
            "먹거리도 빼놓기 어렵다. 음향을 기가막히게 잡아 주셨어요.",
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

        for text, term in (("접촉 사고가 날 뻔해 아찔했습니다.", "사고"), ("교통사고 때문에 늦었어요.", "사고"),
                           ("인기 곶감은 오전 중 품절 가능성 있어요.", "품절"), ("재료가 일찍 품절돼서 못 먹었어요.", "품절")):
            with self.subTest(text=text):
                self.assertIn(term, [h["term"] for h in an.analyze_sentence(text)["highlights"] if h["polarity"] == "부정"])

        # v1.4.2: 블로그 제목·시설 이름·기온은 칭찬이 아님, 실제 칭찬은 유지
        for text in ("주차 완벽 가이드와 완벽 정리", "에어바운스 행복 놀이공간 운영", "날씨 최저 6° / 최고 20°"):
            with self.subTest(text=text):
                self.assertEqual(an.analyze_sentence(text)["highlights"], [])
        for text, term in (("임금님께 진상되던 최고급 명품입니다.", "최고"), ("마무리까지 완벽했어요.", "완벽"),
                           ("가족들과 행복한 시간 보냈어요.", "행복"), ("주차 공간이 부족해서 힘들었어요.", "부족")):
            with self.subTest(text=text):
                self.assertIn(term, [h["term"] for h in an.analyze_sentence(text)["highlights"]])

        real_wait = an.analyze_sentence("30분 넘게 오래 기다렸고 앉을 자리가 없어요.")
        wait_terms = {h["term"] for h in real_wait["highlights"] if h["polarity"] == "부정"}
        self.assertTrue({"오래 기다", "자리가 없"}.issubset(wait_terms))

        # v1.3.1: 단독 '없었' 제거 후에도 실제 불만 구문은 부정으로 잡혀야 함
        for text in ("행사장에 있는 주차장은 개인이 주차를 할수가 없었어요.", "곶감 파느라 정신이 없어서.."):
            with self.subTest(text=text):
                self.assertEqual(an.analyze_sentence(text)["sentiment"], "부정")
        # 칭찬 관용구·강조 표현·'정신없이'는 부정이 아님 (축제와 무관한 일반 표현)
        for text in ("이루 말할 수 없었던 감동이었어요.", "상상할 수 없었던 규모였어요.",
                     "정신이 없을 정도로 볼거리가 많았어요.", "배고픔에 정신없이 먹었지만 맛있었어요."):
            with self.subTest(text=text):
                neg = [h for h in an.analyze_sentence(text)["highlights"] if h["polarity"] == "부정"]
                self.assertEqual(neg, [])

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

    def test_v14_tip_advisory_exception_and_real_complaint_guard(self):
        # 순수 팁·사전 안내 문장 (부정 키워드 포함) -> 중립(팁·안내예외)
        for text in (
            "꿀팁 : 축제기간에는 차량 정체가 심하니 오전시간대 일찍 가는 걸 권장드립니다.",
            "1. 주차 꿀팁 : 죽녹원 정문은 금방 만차예요.",
            "축제 기간에는 혼잡하니 대중교통 또는 오전 방문을 추천드려요.",
        ):
            with self.subTest(tip=text):
                res = an.analyze_sentence(text)
                self.assertEqual(res["sentiment"], "중립")
                self.assertEqual(res["sentiment_score"], 0)
                self.assertEqual(res["highlights"][0]["rule"], "tip_exception")

        # 실제 방문 경험 불만 + 팁이 함께 있으면 부정 유지
        real_exp = an.analyze_sentence(
            "담양 들어가는 길부터 정체가 심했고 주말 방문 예정이라면 일찍 움직이는 게 좋을 것 같더라고요."
        )
        self.assertEqual(real_exp["sentiment"], "부정")

        # 긍정 추천 문장은 팁 예외에 걸리지 않고 긍정 유지
        pos_tip = an.analyze_sentence("아이들과 오전 방문 추천해요! 너무 재밌고 좋았어요.")
        self.assertEqual(pos_tip["sentiment"], "긍정")

        # v1.4 이중부정 보강: 불편함 없 / 정체 없 -> 긍정
        for text in ("여유롭고 임시 주차장이 많아서 크게 불편함은 없었어요.", "정체 없이 현장에 도착할 수 있습니다."):
            with self.subTest(double_neg=text):
                res = an.analyze_sentence(text)
                self.assertEqual(res["sentiment"], "긍정")
                self.assertTrue(any(h["rule"] == "double_negation" for h in res["highlights"]))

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

    def test_pipeline_scoring_uses_same_rules_as_live_analysis(self):
        # 새 축제 적재 파이프라인도 화면 실시간 분석과 같은 판정을 내야 함
        to_en = {"긍정": "positive", "부정": "negative", "중립": "neutral"}
        for text in ("주차장이 만차라 30분 넘게 오래 기다렸어요.", "곶감이 정말 맛있고 친절했어요.",
                     "주말 피크 시간에는 주차장이 혼잡할 수 있습니다.", "동선이 복잡 하지 않고 편했어요."):
            with self.subTest(text=text):
                live = an.analyze_sentence(text)
                self.assertEqual(
                    an.score_sentence_for_pipeline(text),
                    (to_en[live["sentiment"]], live["sentiment_score"], live["sentiment_level"], live["matched_tokens"]),
                )


if __name__ == "__main__":
    unittest.main(verbosity=2)
