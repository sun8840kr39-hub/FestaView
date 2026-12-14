"""텍스트 마이닝 분석 · 형광펜 원문 위치(JS UTF-16) · 워드클라우드 표현별 집계 Blueprint.

시윤님 작업(app.py 기존 API / reviews 스키마)과 충돌하지 않도록 별도 모듈로 분리했다.

기능:
  1) 부분 문자열 오매칭 보완 (예: '시간대별로'의 '별로', '행정체계'의 '정체', '곶감도 사고'의 '사고', '입장료가 없어요'의 '없어')
  2) 형광펜 표시용 원문 위치 정보(highlights): JavaScript UTF-16 code unit 기준 start/end 반환 (이모지 포함 시에도 JS slice 일치)
  3) 워드클라우드 감성 표현별 집계 API:
     - GET  /api/festivals/<festival_id>/terms         (표현별 문장 수 · 극성 · 이중부정 분리 · 연결 review_ids)
     - GET  /api/festivals/<festival_id>/terms/reviews (특정 표현 클릭 시 해당 후기 + highlights 반환, 비로그인 10건 제한)
     - POST /api/analytics/highlights                  (임의 텍스트/배치 형광펜 위치 계산 헬퍼)
"""
import re
from collections import defaultdict

from flask import Blueprint, jsonify, request

LEXICON_VERSION = "KNU-5pt-v1.3"
SENTIMENTS = ("긍정", "부정")

# 축제별 대표 개최 기간 (월-일 기준, 연도별 반복 개최 축제 대조용)
# (start_month, start_day, end_month, end_day, label, event_season)
FESTIVAL_EVENT_WINDOWS = {
    "FST_REAL_01": (1, 10, 1, 26, "1월 중순~하순 (겨울)", "겨울"),      # 상주곶감축제
    "FST_REAL_02": (9, 15, 9, 30, "9월 하순 (가을)", "가을"),           # 상주이야기축제
    "FST_REAL_03": (9, 25, 10, 10, "9월 말~10월 초 (가을)", "가을"),    # 상주세계모자페스티벌
    "FST_REAL_DY_01": (5, 1, 5, 10, "5월 초 어린이날 연휴 (봄)", "봄"), # 담양대나무축제
    "FST_DEMO_01": (4, 1, 4, 15, "4월 상순~중순 (봄)", "봄"),           # 한빛 강변 봄꽃축제
    "FST_DEMO_02": (12, 10, 12, 28, "12월 중순~하순 (겨울)", "겨울"),   # 별빛 호수 야간 미디어 페스타
    "FST_DEMO_03": (7, 25, 8, 10, "7월 말~8월 초 (여름)", "여름"),      # 솔바람 해변 로컬 미식 대전
    "FST_DEMO_04": (10, 10, 10, 25, "10월 중순~하순 (가을)", "가을"),   # 청람 숲속 가족 체험 페스티벌
}

SEASON_ORDER = [
    ("봄", "3~5월", {3, 4, 5}),
    ("여름", "6~8월", {6, 7, 8}),
    ("가을", "9~11월", {9, 10, 11}),
    ("겨울", "12~2월", {12, 1, 2}),
]

TIMING_CONTEXT_GROUPS = {
    "day_type": [
        ("주말·연휴·어린이날", ["주말", "토요일", "일요일", "연휴", "어린이날", "공휴일"]),
        ("평일", ["평일", "월요일", "화요일", "수요일", "목요일", "금요일"]),
    ],
    "time_of_day": [
        ("오전", ["오전", "아침", "일찍", "오픈런"]),
        ("오후", ["오후", "점심", "낮에", "낮시간"]),
        ("저녁·야간", ["저녁", "야간", "밤에", "야경", "불빛", "조명"]),
    ],
    "weather": [
        ("우천(비)", ["비가", "비를", "비오는", "비 오는", "비와서", "우천", "우산", "장마"]),
        ("추위·한파", ["추워", "춥", "한파", "칼바람", "영하"]),
        ("더위·폭염", ["더워", "덥", "폭염", "뙤약볕", "그늘막"]),
    ],
}


def _month_to_season(month: int) -> str:
    for name, _, months in SEASON_ORDER:
        if month in months:
            return name
    return "미상"


def _classify_event_bucket(created_at_str, window):
    """후기 작성일(YYYY-MM-DD)과 축제 대표 개최 기간(월-일)을 대조해 구간을 반환한다."""
    if not created_at_str:
        return "날짜 미상"
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})", str(created_at_str))
    if not m:
        return "날짜 미상"
    if not window:
        return "비시즌"
    from datetime import date
    yr, mo, dy = int(m.group(1)), int(m.group(2)), int(m.group(3))
    try:
        post_d = date(yr, mo, dy)
    except ValueError:
        return "날짜 미상"
    sm, sd, em, ed, _, _ = window

    # 연말~연초 걸침 대비: yr-1, yr, yr+1 중 가장 가까운 개최 기간과 비교
    best_bucket = "비시즌"
    for cand_y in (yr - 1, yr, yr + 1):
        try:
            start_d = date(cand_y, sm, sd)
            end_y = cand_y + (1 if (em, ed) < (sm, sd) else 0)
            end_d = date(end_y, em, ed)
        except ValueError:
            continue
        if start_d <= post_d <= end_d:
            return "개최 기간 중"
        diff_before = (start_d - post_d).days
        diff_after = (post_d - end_d).days
        if 1 <= diff_after <= 14:
            best_bucket = "종료 직후"
        elif 1 <= diff_before <= 30 and best_bucket == "비시즌":
            best_bucket = "개최 전"
    return best_bucket


def _sentiment_stats(pos: int, neg: int):
    tot = pos + neg
    return {
        "total": tot,
        "positive": pos,
        "negative": neg,
        "positive_pct": round(100.0 * pos / tot, 1) if tot else 0.0,
        "negative_pct": round(100.0 * neg / tot, 1) if tot else 0.0,
    }

# 1) 단순 안내·가정형 예외 (0점 중립)
FALSE_NEG_GUIDES = [
    "놓치면 아쉬", "놓치면 아쉽", "혼잡할 수 있", "불편할 수 있", "복잡할 수 있",
    "부족할 수 있", "아쉬움을 남길 뻔", "걱정은 덜어", "불편함 없이", "최소화",
    "만전을 기해", "중요합니다", "검토될 예정", "반영하기로",
]

# 2) 이중 부정 반전 규칙 (띄어쓰기 허용 정규식 -> 긍정 점수로 반전, 부정 집계와 분리)
DOUBLE_NEG_RULES = [
    ("불편하지 않", re.compile(r"불편\s*하지\s*않"), 2),
    ("아쉽지 않", re.compile(r"아쉽\s*지\s*않"), 1),
    ("부족하지 않", re.compile(r"부족\s*하지\s*않"), 1),
    ("막히지 않", re.compile(r"막히\s*지\s*않"), 2),
    ("기다리지 않", re.compile(r"기다리\s*지\s*않"), 2),
    ("비싸지 않", re.compile(r"비싸\s*지\s*않|비싸진\s*않"), 1),
    ("위험하지 않", re.compile(r"위험\s*하지\s*않"), 2),
    ("복잡하지 않", re.compile(r"복잡\s*하지\s*않"), 1),
    ("혼잡하지 않", re.compile(r"혼잡\s*하지\s*않"), 2),
    ("어렵지 않", re.compile(r"어렵\s*지\s*않"), 1),
    ("힘들지 않", re.compile(r"힘들\s*지\s*않"), 1),
]

# 3) 기본 KNU 5단계 축제 도메인 감성 사전 (+2/+1/-1/-2)
SENTIMENT_LEXICON = {
    "최고": 2, "훌륭": 2, "만족": 2, "재미": 2, "재밌": 2, "행복": 2,
    "풍성": 2, "알차": 2, "볼거리 많": 2, "잘 되어": 2, "강추": 2, "완벽": 2,
    "좋았": 1, "좋아": 1, "즐거": 1, "추천": 1, "깨끗": 1, "친절": 1,
    "쾌적": 1, "편했": 1, "편리": 1, "넓고": 1, "맛있": 1, "예쁘": 1,
    "아쉽": -1, "아쉬": -1, "부족": -1, "오래": -1, "기다리": -1, "비싸": -1,
    "별로": -1, "힘들": -1, "없었": -1, "없어": -1, "더워": -1, "추워": -1,
    "좁아": -1, "협소": -1, "복잡": -1, "미흡": -1, "지연": -1, "어렵": -1,
    "어려웠": -1, "마감": -1, "없습니다": -1, "없다": -1,
    "최악": -2, "위험": -2, "사고": -2, "바가지": -2, "짜증": -2, "실망": -2,
    "불친절": -2, "엉망": -2, "부실": -2, "만차": -2, "품절": -2, "혼잡": -2,
    "막히": -2, "정체": -2, "불편": -2, "안 좋": -2, "안내 없": -2,
    "못 앉": -2, "점령": -2, "쓰레기": -2, "아까운": -2, "어이없": -2,
}

# 긴 표현 우선 매칭 (예: '안내 없'이 '없'보다 먼저 매칭)
_SORTED_LEXICON = sorted(SENTIMENT_LEXICON.items(), key=lambda kv: (-len(kv[0]), kv[0]))

# 부분 문자열 오매칭 방지 패턴
# '입장료가 없어요', '바가지가 전혀 없다', '쓰레기 하나가 없습니다'처럼 부담·불편이 '없다'는 긍정 맥락
_FREE_NO_PREFIX_RE = re.compile(
    r"(입장료|주차비|체험비|참가비|이용료|요금|비용|걱정|부담|문제|불편함?|부족함|후회|손색|무리|지장|아쉬움"
    r"|바가지|쓰레기|카페인|품절|스트레스|웨이팅)"
    r"(가|이|도|은|는|을|를|\s){0,3}(하나(가|도)?\s*)?((전혀|별로|딱히|크게|거의|하나도)\s*)?$"
)
# '지루할 틈이 없어요', '다름없어요', '놓칠 수 없습니다', '이만한 품종이 없다' 같은 긍정·중립 관용구
_NO_IDIOM_PREFIX_RE = re.compile(
    r"(틈이|틈도|다름|따로|장난|이만한\s*\S+|빠진\s*(것|게)이?|"
    r"(빼놓을|놓칠|지나칠|않을|안\s?나올|견줄|단정할|비교할)\s*(수|순)\s*(가|는|도)?)\s*$"
)
# '소개문에 없어요', '누리집에는 입장료 안내가 없습니다'처럼 자료에 정보가 없다는 설명(방문 경험 아님)
_INFO_ABSENT_PREFIX_RE = re.compile(
    r"(소개문|누리집|홈페이지|공식\s*안내|공개\s*안내|안내문)(에|에는|에서|엔)?\s(\S+\s){0,3}$"
)
_BUY_SAGO_PREFIX_RE = re.compile(r"(도|를|을|거|것|많이|잔뜩|하나|둘)\s+$")
# '사고'는 사고(accident) 맥락일 때만 부정. '사고파는', '곶감사고', '기념품 사고', '행사고'는 제외
_ACCIDENT_PREFIX_RE = re.compile(r"(안전|교통|충돌|추락|낙상|인명|대형|압사|화재|차량|접촉)$")
_ACCIDENT_SUFFIX_RE = re.compile(
    r"^(가|는|도|를|로)?\s*(발생|위험|우려|예방|방지|대비|당|났|날\s|날까|나지|나면|나서|가\s*나|가\s*났|가\s*날|를\s*막)"
)
# '기다리'는 대기 부담이 드러날 때만 부정. '기다리던 축제', '여러분을 기다리고 있어요'는 기대·환영 표현
_WAIT_SUFFIX_RE = re.compile(r"^(느라|다가|다\s|다지|기\s*(힘|지루|지쳐)|는\s*(줄|데만|게\s*힘))")
_WAIT_CONTEXT_RE = re.compile(r"(줄|오래|한참|장시간|시간\s*넘|분\s*넘|분\s*이상|시간\s*이상|지쳐|지루|힘들|대기)")
# '오래'는 기다림·소요 맥락일 때만 부정. '오래 두고 먹을', '오래 이어져 온'은 제외
_LONG_SUFFIX_RE = re.compile(r"^\s*(기다|걸|서\s*있|서있|줄|대기|지체|머물러야)")
_SOLDOUT_OK_SUFFIX_RE = re.compile(r"^\s*(없|걱정|가능성|될\s*수|임박|주의|예상|되기\s*전)")
# '입장 마감 18:00', '4월 24일 마감' 같은 시간 안내
_CLOSE_TIME_SUFFIX_RE = re.compile(r"^\s*[:：]?\s*\d{1,2}\s*[:：시]\s*\d")
_CLOSE_DATE_PREFIX_RE = re.compile(r"\d+\s*일\s*$")
# '혼잡도', '혼잡 예상', '혼잡을 피하는'은 예보·안내
_CROWD_GUIDE_SUFFIX_RE = re.compile(r"^(도|\s*(가능성|예상|대비)|\s*[을를]\s*(피|줄|덜))")


def _to_utf16_offset(text: str, py_index: int) -> int:
    """Python str 인덱스를 JavaScript UTF-16 code unit 인덱스로 변환한다."""
    return len(text[:py_index].encode("utf-16-le")) // 2


# '바가지가 전혀 없다', '쓰레기 하나가 없습니다', '불편함은 없었어요'처럼 부정 명사가 '없다'로 부정되는 경우
_ABSENT_NOUNS = ("불편", "쓰레기", "바가지", "품절", "혼잡", "부족", "짜증", "정체", "위험")
_ABSENT_SUFFIX_RE = re.compile(
    r"^(함|감)?(이|가|은|는|도)?\s*(하나(가|도)?\s*)?((전혀|별로|딱히|크게|거의|하나도)\s*)?없"
)


def _is_false_positive(term: str, text: str, start: int, end: int) -> bool:
    """부분 문자열·동음이의어 오매칭 여부를 판별한다."""
    prefix = text[:start]
    suffix = text[end:]

    if term in _ABSENT_NOUNS and _ABSENT_SUFFIX_RE.search(suffix):
        return True

    if term == "별로":
        # '시간대별로', '지역별로', '종류별로' 등 앞 음절에 붙은 조사/접미사 차단
        if start > 0 and "가" <= text[start - 1] <= "힣":
            return True
    elif term == "정체":
        # '정체성', '정체불명', '행정체계' 차단
        if suffix.startswith(("성", "불명")) or (prefix.endswith("행") and suffix.startswith("계")):
            return True
    elif term == "사고":
        # 사고(accident) 맥락만 부정: '접촉사고', '안전사고', '사고 위험', '사고가 났'
        if _ACCIDENT_PREFIX_RE.search(prefix):
            return False
        if suffix.startswith(("싶", "파")) or _BUY_SAGO_PREFIX_RE.search(prefix):
            return True  # '사고싶다', '사고파는', '곶감도 사고'
        if prefix and "가" <= prefix[-1] <= "힣":
            return True  # '곶감사고', '행사고'
        return not _ACCIDENT_SUFFIX_RE.search(suffix)
    elif term == "기다리":
        if _WAIT_SUFFIX_RE.search(suffix):
            return False
        return not _WAIT_CONTEXT_RE.search(prefix[-12:] + " " + suffix[:16])
    elif term == "오래":
        if suffix.startswith(("된", "되", "도록")):
            return True  # '오래된 전통', '오래도록'
        return not (_LONG_SUFFIX_RE.search(suffix) or "줄" in prefix[-8:])
    elif term == "품절":
        if _SOLDOUT_OK_SUFFIX_RE.search(suffix):
            return True  # '품절 없는 축제', '품절 가능성'
    elif term == "마감":
        if _CLOSE_TIME_SUFFIX_RE.search(suffix) or _CLOSE_DATE_PREFIX_RE.search(prefix):
            return True
    elif term == "혼잡":
        if _CROWD_GUIDE_SUFFIX_RE.search(suffix) or prefix.rstrip().endswith("덜"):
            return True
    elif term in ("아쉬", "아쉽"):
        if re.match(r"^울\s*(정도|만큼)", suffix):
            return True  # '그냥 가기엔 아쉬울 정도로 다채로운'
    elif term == "힘들":
        if prefix.rstrip().endswith("덜"):
            return True  # '덜 힘들게'
    elif term == "안내 없":
        # '누리집에 안내 없음'은 자료 확인 메모(방문 경험 아님). '현장에 안내 없어서 헤맸다'는 그대로 부정
        if re.search(r"(소개문|누리집|홈페이지|공식\s*사이트)(에|에는|엔)?\s*$", prefix):
            return True
    elif term in ("없어", "없었", "없다", "없습니다"):
        # '입장료가 없어요', '지루할 틈이 없어요', '소개문에 없어요' 등 긍정·관용·정보 부재 맥락 차단
        tail = prefix[-24:]
        if _FREE_NO_PREFIX_RE.search(tail) or _NO_IDIOM_PREFIX_RE.search(tail) or _INFO_ABSENT_PREFIX_RE.search(tail):
            return True
    return False


def _overlaps(occupied, start: int, end: int) -> bool:
    for s, e in occupied:
        if start < e and end > s:
            return True
    return False


def analyze_sentence(text: str):
    """문장 1건의 감성 점수·등급·토큰 및 JS UTF-16 기준 형광펜 highlights를 반환한다."""
    if not text:
        return {
            "sentiment": "중립",
            "sentiment_score": 0,
            "sentiment_level": "중립",
            "matched_tokens": "",
            "highlights": [],
        }

    # 1) 안내·가정형 예외 우선 검사 (예외 매칭 시 중립 처리)
    for fg in FALSE_NEG_GUIDES:
        idx = text.find(fg)
        if idx != -1:
            end = idx + len(fg)
            return {
                "sentiment": "중립",
                "sentiment_score": 0,
                "sentiment_level": "중립(안내예외)",
                "matched_tokens": f"{fg}(0:예외)",
                "highlights": [{
                    "start": _to_utf16_offset(text, idx),
                    "end": _to_utf16_offset(text, end),
                    "text": text[idx:end],
                    "term": fg,
                    "polarity": "중립",
                    "score": 0,
                    "rule": "guide_exception",
                }],
            }

    occupied = []
    raw_spans = []  # (py_start, py_end, canonical_term, polarity, score, rule)

    # 2) 이중 부정 반전 우선 탐지 (내부 부정 어근과 겹치지 않게 선점)
    for canonical, pat, pos_sc in DOUBLE_NEG_RULES:
        for m in pat.finditer(text):
            s, e = m.start(), m.end()
            if _overlaps(occupied, s, e):
                continue
            occupied.append((s, e))
            raw_spans.append((s, e, canonical, "긍정", pos_sc, "double_negation"))

    # 3) 기본 감성 사전 매칭 (긴 표현 우선 + 오매칭 방지 + 중복 등장 모두 하이라이트)
    for term, sc in _SORTED_LEXICON:
        start_search = 0
        while True:
            idx = text.find(term, start_search)
            if idx == -1:
                break
            end = idx + len(term)
            start_search = end
            if _overlaps(occupied, idx, end):
                continue
            if _is_false_positive(term, text, idx, end):
                continue
            occupied.append((idx, end))
            polarity = "긍정" if sc > 0 else "부정"
            raw_spans.append((idx, end, term, polarity, sc, "lexicon"))

    raw_spans.sort(key=lambda item: item[0])

    # 점수 합산은 문장 내 동일 표현이 반복돼도 1회만 반영 (과도한 점수 부풀림 방지)
    seen_terms = set()
    total_score = 0
    token_labels = []
    highlights = []
    for s, e, canonical, polarity, sc, rule in raw_spans:
        highlights.append({
            "start": _to_utf16_offset(text, s),
            "end": _to_utf16_offset(text, e),
            "text": text[s:e],
            "term": canonical,
            "polarity": polarity,
            "score": sc,
            "rule": rule,
        })
        key = (canonical, rule)
        if key not in seen_terms:
            seen_terms.add(key)
            total_score += sc
            if rule == "double_negation":
                token_labels.append(f"{canonical}(+{sc}:이중부정)")
            else:
                token_labels.append(f"{canonical}({'+' if sc > 0 else ''}{sc})")

    if total_score >= 2:
        sentiment, level = "긍정", "강한 긍정"
    elif total_score == 1:
        sentiment, level = "긍정", "약한 긍정"
    elif total_score <= -2:
        sentiment, level = "부정", "강한 부정"
    elif total_score == -1:
        sentiment, level = "부정", "약한 부정"
    else:
        sentiment, level = "중립", "중립"

    return {
        "sentiment": sentiment,
        "sentiment_score": total_score,
        "sentiment_level": level,
        "matched_tokens": ", ".join(token_labels),
        "highlights": highlights,
    }


def extract_highlights(text: str):
    """형광펜 표시용 원문 위치 정보 리스트만 반환한다."""
    return analyze_sentence(text)["highlights"]


def register_analytics(app, get_cursor, optional_auth_user_id, guest_review_limit=10):
    """app.py에 워드클라우드 집계 및 형광펜 분석 Blueprint를 등록한다."""
    bp = Blueprint("analytics", __name__)

    def _build_review_filter(festival_id):
        category_id = (request.args.get("category_id") or "").strip() or None
        source = (request.args.get("source") or "").strip() or None
        sentiment = (request.args.get("sentiment") or "").strip() or None
        year_raw = (request.args.get("year") or "").strip()
        year = None
        if sentiment and sentiment not in SENTIMENTS:
            return None, None, None, ("sentiment는 '긍정' 또는 '부정'만 가능합니다", 400)
        if year_raw:
            try:
                year = int(year_raw)
            except ValueError:
                return None, None, None, ("year는 숫자여야 합니다", 400)

        where = ["r.festival_id = %s"]
        params = [festival_id]
        if category_id:
            where.append("r.category_id = %s")
            params.append(category_id)
        if source:
            where.append("r.source = %s")
            params.append(source)
        if sentiment:
            where.append("r.sentiment = %s")
            params.append(sentiment)
        if year is not None:
            where.append("r.year = %s")
            params.append(year)
        filters = {"category_id": category_id, "source": source, "sentiment": sentiment, "year": year}
        return " AND ".join(where), params, filters, None

    @bp.get("/api/festivals/<festival_id>/terms")
    def festival_terms(festival_id):
        """워드클라우드용 감성 표현별 집계 API.
        - 한 문장에 같은 표현이 반복돼도 1문장으로 계산
        - 이중부정 반전 표현은 긍정으로 분리 집계 (부정 집계와 혼합 방지)
        - 연결된 review_ids를 함께 반환해 클릭 시 원문 후기 조회 가능"""
        where_sql, params, filters, err = _build_review_filter(festival_id)
        if err:
            return jsonify({"ok": False, "error": err[0]}), err[1]
        try:
            limit = min(max(int(request.args.get("limit", 50)), 1), 200)
        except ValueError:
            return jsonify({"ok": False, "error": "limit는 숫자여야 합니다"}), 400

        with get_cursor() as cur:
            cur.execute("SELECT festival_id, name, region FROM festivals WHERE festival_id = %s", (festival_id,))
            festival = cur.fetchone()
            if not festival:
                return jsonify({"ok": False, "error": f"축제를 찾을 수 없습니다: {festival_id}"}), 404
            cur.execute(
                f"SELECT r.review_id, r.content FROM reviews r WHERE {where_sql} ORDER BY r.review_id",
                params,
            )
            rows = cur.fetchall()

        # (term, polarity, rule) -> {score, review_ids(set)}
        buckets = defaultdict(lambda: {"score": 0, "review_ids": []})
        for row in rows:
            res = analyze_sentence(row["content"] or "")
            seen_in_sentence = set()
            for hl in res["highlights"]:
                if hl["polarity"] not in SENTIMENTS:
                    continue
                if filters["sentiment"] and hl["polarity"] != filters["sentiment"]:
                    continue
                key = (hl["term"], hl["polarity"], hl["rule"])
                if key in seen_in_sentence:
                    continue
                seen_in_sentence.add(key)
                b = buckets[key]
                b["score"] = hl["score"]
                b["review_ids"].append(row["review_id"])

        items = []
        for (term, polarity, rule), info in buckets.items():
            items.append({
                "term": term,
                "polarity": polarity,
                "rule": rule,
                "score": info["score"],
                "sentence_count": len(info["review_ids"]),
                "review_ids": info["review_ids"],
            })
        items.sort(key=lambda x: (-x["sentence_count"], x["term"]))

        return jsonify({
            "ok": True,
            "festival": festival,
            "filters": filters,
            "meta": {
                "lexicon_version": LEXICON_VERSION,
                "total_reviews_analyzed": len(rows),
                "grouping_rule": "문장당 동일 표현 1회 집계, 이중부정 반전 표현은 긍정 그룹으로 별도 분리",
            },
            "count": min(len(items), limit),
            "total_terms": len(items),
            "data": items[:limit],
        })

    @bp.get("/api/festivals/<festival_id>/terms/reviews")
    def festival_term_reviews(festival_id):
        """워드클라우드에서 특정 감성 표현 클릭 시 해당 표현이 등장한 실제 후기 + highlights 반환."""
        term = (request.args.get("term") or "").strip()
        if not term:
            return jsonify({"ok": False, "error": "term 파라미터는 필수입니다"}), 400
        polarity = (request.args.get("polarity") or "").strip() or None
        if polarity and polarity not in SENTIMENTS:
            return jsonify({"ok": False, "error": "polarity는 '긍정' 또는 '부정'만 가능합니다"}), 400

        where_sql, params, filters, err = _build_review_filter(festival_id)
        if err:
            return jsonify({"ok": False, "error": err[0]}), err[1]
        try:
            limit = min(max(int(request.args.get("limit", 20)), 1), 100)
            offset = max(int(request.args.get("offset", 0)), 0)
        except ValueError:
            return jsonify({"ok": False, "error": "limit/offset은 숫자여야 합니다"}), 400

        auth_user_id = optional_auth_user_id()
        if auth_user_id is None:
            limit = min(limit, guest_review_limit)
            offset = 0

        with get_cursor() as cur:
            cur.execute("SELECT festival_id, name, region FROM festivals WHERE festival_id = %s", (festival_id,))
            festival = cur.fetchone()
            if not festival:
                return jsonify({"ok": False, "error": f"축제를 찾을 수 없습니다: {festival_id}"}), 404
            cur.execute(
                f"""SELECT r.review_id, r.category_id, c.category_name, r.tag_id, t.tag_name,
                           r.sentiment, r.source, r.content, DATE_FORMAT(r.created_at, '%%Y-%%m-%%d') AS created_at
                    FROM reviews r
                    JOIN categories c ON c.category_id = r.category_id
                    LEFT JOIN tags t  ON t.tag_id = r.tag_id
                    WHERE {where_sql}
                    ORDER BY r.created_at DESC, r.review_id""",
                params,
            )
            rows = cur.fetchall()

        matched = []
        for row in rows:
            res = analyze_sentence(row["content"] or "")
            if any(hl["term"] == term and (not polarity or hl["polarity"] == polarity) for hl in res["highlights"]):
                enriched = dict(row)
                enriched["sentiment_score"] = res["sentiment_score"]
                enriched["sentiment_level"] = res["sentiment_level"]
                enriched["matched_tokens"] = res["matched_tokens"]
                enriched["highlights"] = res["highlights"]
                matched.append(enriched)

        total = len(matched)
        return jsonify({
            "ok": True,
            "authenticated": auth_user_id is not None,
            "guest_limited": auth_user_id is None and total > guest_review_limit,
            "festival": festival,
            "term": term,
            "polarity": polarity,
            "filters": filters,
            "total": total,
            "limit": limit,
            "offset": offset,
            "data": matched[offset:offset + limit],
        })

    @bp.post("/api/analytics/highlights")
    def compute_highlights():
        """임의 문장 1건(text) 또는 여러 건(texts)의 JS UTF-16 기준 highlights 계산 헬퍼."""
        body = request.get_json(silent=True) or {}
        if isinstance(body.get("texts"), list):
            texts = body["texts"][:200]
            return jsonify({
                "ok": True,
                "lexicon_version": LEXICON_VERSION,
                "count": len(texts),
                "data": [analyze_sentence(str(t or "")) for t in texts],
            })
        text = body.get("text")
        if text is None:
            return jsonify({"ok": False, "error": "text 또는 texts(배열)가 필요합니다"}), 400
        return jsonify({
            "ok": True,
            "lexicon_version": LEXICON_VERSION,
            "data": analyze_sentence(str(text)),
        })

    @bp.get("/api/festivals/<festival_id>/timing")
    def festival_timing(festival_id):
        """개별 축제의 개최 시기 대조(작성일 vs 실제 개최기간) · 연도/월별 추이 · 시간대/연휴/날씨 이슈 분석."""
        where_sql, params, filters, err = _build_review_filter(festival_id)
        if err:
            return jsonify({"ok": False, "error": err[0]}), err[1]

        with get_cursor() as cur:
            cur.execute(
                "SELECT festival_id, name, region, analysis_period FROM festivals WHERE festival_id = %s",
                (festival_id,),
            )
            festival = cur.fetchone()
            if not festival:
                return jsonify({"ok": False, "error": f"축제를 찾을 수 없습니다: {festival_id}"}), 404
            cur.execute(
                f"""SELECT r.review_id, r.year, r.sentiment, r.content,
                           DATE_FORMAT(r.created_at, '%%Y-%%m-%%d') AS created_at
                    FROM reviews r WHERE {where_sql} ORDER BY r.review_id""",
                params,
            )
            rows = cur.fetchall()

        window = FESTIVAL_EVENT_WINDOWS.get(festival_id)
        bucket_order = ["개최 전", "개최 기간 중", "종료 직후", "비시즌", "날짜 미상"]
        bucket_counts = {b: [0, 0] for b in bucket_order}  # [pos, neg]
        monthly = defaultdict(lambda: [0, 0])
        yearly = defaultdict(lambda: [0, 0])
        null_date_count = 0

        ctx_counts = {
            grp: {label: {"pos": 0, "neg": 0, "review_ids": []} for label, _ in items}
            for grp, items in TIMING_CONTEXT_GROUPS.items()
        }

        for r in rows:
            is_pos = r["sentiment"] == "긍정"
            dt = r.get("created_at")
            if not dt:
                null_date_count += 1
            else:
                ym = str(dt)[:7]
                monthly[ym][0 if is_pos else 1] += 1
                yr = int(str(dt)[:4])
                yearly[yr][0 if is_pos else 1] += 1

            b = _classify_event_bucket(dt, window)
            bucket_counts[b][0 if is_pos else 1] += 1

            content = r.get("content") or ""
            for grp, items in TIMING_CONTEXT_GROUPS.items():
                for label, kws in items:
                    if any(k in content for k in kws):
                        entry = ctx_counts[grp][label]
                        entry["pos" if is_pos else "neg"] += 1
                        entry["review_ids"].append(r["review_id"])

        event_comparison = [
            {"bucket": b, **_sentiment_stats(bucket_counts[b][0], bucket_counts[b][1])}
            for b in bucket_order
        ]
        monthly_trend = [
            {"ym": ym, "year": int(ym[:4]), "month": int(ym[5:7]), **_sentiment_stats(v[0], v[1])}
            for ym, v in sorted(monthly.items())
        ]
        yearly_trend = [
            {"year": yr, **_sentiment_stats(v[0], v[1])}
            for yr, v in sorted(yearly.items())
        ]
        context_signals = {
            grp: [
                {
                    "label": label,
                    **_sentiment_stats(entry["pos"], entry["neg"]),
                    "review_ids": entry["review_ids"],
                }
                for label, entry in grp_map.items()
            ]
            for grp, grp_map in ctx_counts.items()
        }

        return jsonify({
            "ok": True,
            "festival": festival,
            "filters": filters,
            "meta": {
                "date_basis": "후기 작성일(created_at) 기준 대조, 날짜 미상(NULL) 별도 분리",
                "event_window_label": window[4] if window else "개최 기간 미등록",
                "event_season": window[5] if window else None,
                "total_reviews": len(rows),
                "dated_reviews": len(rows) - null_date_count,
                "null_date_count": null_date_count,
            },
            "event_period_comparison": event_comparison,
            "yearly_trend": yearly_trend,
            "monthly_trend": monthly_trend,
            "context_signals": context_signals,
        })

    @bp.get("/api/analytics/seasons")
    def seasonal_sentiment():
        """전체 축제 통합 봄·여름·가을·겨울 4계절별 감성 분석 API.
        파라미터:
          - basis: 'event'(축제 대표 개최 계절 기준) | 'post_date'(기본, 후기 작성 월 기준, 날짜 미상 제외)
          - type:  'real' | 'demo' (선택)
          - category_id, source (선택)"""
        basis = (request.args.get("basis") or "post_date").strip()
        if basis not in ("post_date", "event"):
            return jsonify({"ok": False, "error": "basis는 'post_date' 또는 'event'만 가능합니다"}), 400
        ftype = (request.args.get("type") or "").strip() or None
        if ftype and ftype not in ("real", "demo"):
            return jsonify({"ok": False, "error": "type은 'real' 또는 'demo'만 가능합니다"}), 400
        category_id = (request.args.get("category_id") or "").strip() or None
        source = (request.args.get("source") or "").strip() or None

        where, params = [], []
        if ftype == "real":
            where.append("LEFT(r.festival_id, 9) = 'FST_REAL_'")
        elif ftype == "demo":
            where.append("LEFT(r.festival_id, 9) = 'FST_DEMO_'")
        if category_id:
            where.append("r.category_id = %s")
            params.append(category_id)
        if source:
            where.append("r.source = %s")
            params.append(source)
        where_sql = ("WHERE " + " AND ".join(where)) if where else ""

        with get_cursor() as cur:
            cur.execute("SELECT category_id, category_name FROM categories ORDER BY sort_order")
            cats = cur.fetchall()
            cur.execute(
                f"""SELECT r.festival_id, f.name AS festival_name, r.category_id, r.sentiment,
                           DATE_FORMAT(r.created_at, '%%Y-%%m-%%d') AS created_at
                    FROM reviews r JOIN festivals f ON f.festival_id = r.festival_id
                    {where_sql}""",
                params,
            )
            rows = cur.fetchall()

        season_data = {
            name: {
                "pos": 0, "neg": 0,
                "cats": {c["category_id"]: [0, 0] for c in cats},
                "fests": defaultdict(lambda: {"name": "", "count": 0}),
            }
            for name, _, _ in SEASON_ORDER
        }
        excluded_null_dates = 0

        for r in rows:
            if basis == "event":
                win = FESTIVAL_EVENT_WINDOWS.get(r["festival_id"])
                season = win[5] if win else "미상"
            else:
                dt = r.get("created_at")
                if not dt:
                    excluded_null_dates += 1
                    continue
                season = _month_to_season(int(str(dt)[5:7]))

            if season not in season_data:
                continue
            sd = season_data[season]
            is_pos = r["sentiment"] == "긍정"
            sd["pos" if is_pos else "neg"] += 1
            if r["category_id"] in sd["cats"]:
                sd["cats"][r["category_id"]][0 if is_pos else 1] += 1
            finfo = sd["fests"][r["festival_id"]]
            finfo["name"] = r["festival_name"]
            finfo["count"] += 1

        result = []
        for name, months_label, _ in SEASON_ORDER:
            sd = season_data[name]
            result.append({
                "season": name,
                "months": months_label,
                **_sentiment_stats(sd["pos"], sd["neg"]),
                "by_category": [
                    {
                        "category_id": c["category_id"],
                        "category_name": c["category_name"],
                        **_sentiment_stats(sd["cats"][c["category_id"]][0], sd["cats"][c["category_id"]][1]),
                    }
                    for c in cats
                ],
                "festivals": sorted(
                    [{"festival_id": fid, "name": v["name"], "count": v["count"]} for fid, v in sd["fests"].items()],
                    key=lambda x: -x["count"],
                ),
            })

        return jsonify({
            "ok": True,
            "basis": basis,
            "filters": {"type": ftype, "category_id": category_id, "source": source},
            "meta": {
                "total_reviews_scanned": len(rows),
                "null_date_excluded": excluded_null_dates,
                "basis_description": (
                    "축제 대표 개최 계절 기준 집계" if basis == "event"
                    else "후기 작성일(created_at) 월 기준 집계 (날짜 미상 NULL 제외)"
                ),
            },
            "data": result,
        })

    app.register_blueprint(bp)
