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

LEXICON_VERSION = "KNU-5pt-v1.4.2"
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
    "혼잡 예상", "혼잡이 예상", "혼잡 가능성", "혼잡이 우려", "예상됩니다",
    "예상돼요", "예상되어", "대비하여",
]

# 1-2) 부정 판정 문장 내 순수 팁·사전 안내 예외 (total_score < 0일 때만 적용, 긍정 추천 문장은 유지)
#      단, 실제 방문 경험 불만(과거형·직접 경험)이 함께 있으면 예외 미적용(부정 유지)
_TIP_ADVISORY_RE = re.compile(
    r"(꿀팁|방문\s*팁|주차\s*팁|주차\s*안내|교통\s*안내|이용\s*팁|관람\s*팁|"
    r"주차\s*정보|교통\s*정보|교통편\s*가이드|방문\s*시\s*참고|"
    r"권장(합니다|드립니다|해요|해\s*드립니다)?|"
    r"추천(합니다|드립니다|해요|해\s*드려요|드려요|해\s*드립니다)?|"
    r"고려해\s*보|참고하(세요|시길|면)|미리\s*(확인|체크|예약|도착|알아보)|"
    r"일찍\s*(가시|도착|방문|출발|서둘러)|오전\s*(방문|일찍|시간대)|평일\s*방문|"
    r"가급적|활용하(세요|시는|면)|이용하(세요|시는\s*것|시길|면\s*좋)|"
    r"방문\s*전|출발\s*전|방문\s*계획이라면|계획하시면|여유를\s*두세요|"
    r"운영될\s*예정|예정입니다|출처\s*[-:]|"
    r"혼잡할\s*예정|혼잡\s*가능|혼잡하므로|혼잡하니|만차될\s*확률|"
    r"피하고\s*싶다면|피하는\s*방법|피하기\s*위해|인파\s*피하기|"
    r"것이\s*좋습니다|감안해야\s*합니다)"
)
_REAL_COMPLAINT_GUARD_RE = re.compile(
    r"(심했|힘들었|불편했|아쉬웠|답답했|짜증|최악|실망|엉망|바가지|고생|"
    r"기다렸|막혔|막혀서|못\s*했|못했|포기했|돌아갔|없어서\s*힘|없어서\s*불편|"
    r"빡셈|빡세|느꼈|겪었|먹었는데|갔는데|왔는데|다녀왔|가보니|가봤는데|해보니)"
)

# 2) 이중 부정 반전 규칙 (띄어쓰기 허용 정규식 -> 긍정 점수로 반전, 부정 집계와 분리)
DOUBLE_NEG_RULES = [
    ("불편하지 않", re.compile(r"불편\s*하지\s*않"), 2),
    ("불편함 없", re.compile(r"불편함[은이]?\s*없"), 2),
    ("정체 없", re.compile(r"정체[가]?\s*없"), 2),
    ("아쉽지 않", re.compile(r"아쉽\s*지\s*않"), 1),
    ("부족하지 않", re.compile(r"부족\s*하지\s*않"), 1),
    ("막히지 않", re.compile(r"막히\s*지\s*않"), 2),
    ("기다리지 않", re.compile(r"기다리\s*지\s*않"), 2),
    ("비싸지 않", re.compile(r"비싸\s*지\s*않|비싸진\s*않"), 1),
    ("위험하지 않", re.compile(r"위험\s*하지\s*않"), 2),
    ("복잡하지 않", re.compile(r"복잡\s*하지\s*않"), 1),
    ("혼잡하지 않", re.compile(r"혼잡\s*하지\s*않"), 2),
]

# 3) 기본 KNU 5단계 축제 도메인 감성 사전 (+2/+1/-1/-2)
#    v1.3 정밀화: 과광범위 단독 어근('기다리','오래','없어/없다/없었/없습니다') 제거 ->
#    실제 대기·결핍 불만 구문('오래 기다','장시간 기다','자리 없','공간 없' 등)만 매칭
SENTIMENT_LEXICON = {
    "최고": 2, "훌륭": 2, "만족": 2, "재미": 2, "재밌": 2, "행복": 2,
    "풍성": 2, "알차": 2, "볼거리 많": 2, "잘 되어": 2, "강추": 2, "완벽": 2,
    "좋았": 1, "좋아": 1, "즐거": 1, "추천": 1, "깨끗": 1, "친절": 1,
    "쾌적": 1, "편했": 1, "편리": 1, "넓고": 1, "맛있": 1, "예쁘": 1,
    # 약한 부정 (-1): 구체적 불편·대기·결핍 표현
    "아쉽": -1, "아쉬": -1, "부족": -1, "비싸": -1, "별로": -1, "힘들": -1,
    "더워": -1, "추워": -1, "좁아": -1, "협소": -1, "복잡": -1, "미흡": -1,
    "지연": -1, "어렵": -1, "어려웠": -1, "조기 마감": -1, "재료 마감": -1,
    "오래 기다": -1, "오래 걸": -1, "오래 서": -1, "오래 대기": -1, "너무 오래": -1,
    "장시간 기다": -1, "한참 기다": -1, "계속 기다": -1, "기다려야": -1, "기다리다 지": -1,
    "줄이 길": -1, "줄이 너무": -1, "대기가 길": -1, "웨이팅이 길": -1,
    "자리 없": -1, "자리가 없": -1, "공간 없": -1, "공간이 없": -1,
    "그늘 없": -1, "그늘이 없": -1, "쉼터 없": -1, "벤치 없": -1,
    "볼거리 없": -1, "볼 게 없": -1, "볼게 없": -1, "특색 없": -1,
    "먹을 곳 없": -1, "주차장 없": -1, "재미없": -1, "재미 없": -1, "안내가 없": -1,
    # v1.3.1: 단독 '없었' 제거로 빠진 실제 불만 구문 복원 (예: '주차를 할수가 없었어요', '정신이 없어서')
    "할수가 없었": -1, "할 수가 없었": -1, "할 수 없었": -1, "할수 없었": -1, "정신이 없": -1,
    # 강한 부정 (-2): 안전·혼잡·운영 장애·심각 불만
    "최악": -2, "위험": -2, "사고": -2, "바가지": -2, "짜증": -2, "실망": -2,
    "불친절": -2, "엉망": -2, "부실": -2, "만차": -2, "품절": -2, "혼잡": -2,
    "막히": -2, "정체": -2, "불편": -2, "안 좋": -2, "안내 없": -2,
    "못 앉": -2, "점령": -2, "쓰레기": -2, "아까운": -2, "어이없": -2,
}

# 긴 표현 우선 매칭 (예: '안내 없'이 '없'보다 먼저 매칭)
_SORTED_LEXICON = sorted(SENTIMENT_LEXICON.items(), key=lambda kv: (-len(kv[0]), kv[0]))

# 부분 문자열 오매칭 방지 패턴
_FREE_NO_PREFIX_RE = re.compile(
    r"(입장료|주차비|체험비|참가비|이용료|요금|비용|걱정|부담|문제|불편|부족함|후회|손색|무리|지장|아쉬움)"
    r"(가|이|도|은|는|을|를|\s){0,3}$"
)
# '사고'는 '사다'의 활용('곶감사고', '사고파는', '한 번 사고,')과 겹치므로 사고 맥락이 확인될 때만 부정으로 본다.
_ACCIDENT_PREFIX_RE = re.compile(r"(접촉|안전|교통|추돌|충돌|낙상|인명|대형|차량|자동차|큰|작은)\s*$")
_ACCIDENT_SUFFIX_RE = re.compile(r"\s*(가|나|날|난|났|위험|예방|방지|발생|다발|우려|소식|처리|접수|현장|때문|[를을]\s*당|로\s*인)")
_NO_ACCIDENT_SUFFIX_RE = re.compile(r"\s*(없|0건|제로)")
# '품절 없는 축제', '품절 걱정 없이'는 부정이 아니다. ('품절 가능성'은 운영 위험 예보로 부정 유지)
_NO_SOLDOUT_SUFFIX_RE = re.compile(r"\s*(없|걱정\s*없|제로|0건)")
_PRAISE_CANNOT_PREFIX_RE = re.compile(r"(말|상상|표현|형언|비교|감탄|설명|이루\s*다\s*말)$")
_DEGREE_SUFFIX_RE = re.compile(r"(을|었을)\s*(정도|만큼)")


# v1.4.2 일반 문맥 예외 (축제와 무관하게 생기는 오분류)
_ABSENT_SUFFIX_RE = re.compile(r"(가|는|도|이|요금|걱정)?\s*(전혀|하나도|하나가|하나|조차)?\s*(없|안\s*나)")
_WASTE_GUIDE_SUFFIX_RE = re.compile(r"\s*(는|를)?\s*(지정된|배출을\s*줄|줄이|분리|되가져)")
_PRAISE_DEGREE_SUFFIX_RE = re.compile(r"(울|운|을)?\s*(정도|만큼)")
_PRAISE_SHORT_PREFIX_RE = re.compile(r"(기엔|기에는|로는|으로는)\s*$")
_LESS_PREFIX_RE = re.compile(r"덜\s*$")
_BUSY_LIFE_SUFFIX_RE = re.compile(r"한\s*(일상|도심|일정|도시)")
_BODY_PREFIX_RE = re.compile(r"(다리|몸|거동|걸음)\s*(가|이)?\s*$")
_CANT_SKIP_PREFIX_RE = re.compile(r"(빼놓기|놓치기|고르기)\s*$")
_TITLE_SUFFIX_RE = re.compile(r"\s*(가이드|공략|정리)")
_TEMPERATURE_SUFFIX_RE = re.compile(r"(\s*-?\d+\s*(°|도|℃)|\s*기온)")


def _is_context_false_positive(term: str, prefix: str, suffix: str) -> bool:
    """'바가지 없는', '아쉬울 정도로', '완벽 가이드'처럼 문맥상 평가가 아닌 매칭을 거른다."""
    if term in ("바가지", "쓰레기") and _ABSENT_SUFFIX_RE.match(suffix):
        return True  # 바가지요금 없었고, 쓰레기 하나 없이
    if term == "쓰레기" and _WASTE_GUIDE_SUFFIX_RE.match(suffix):
        return True  # 쓰레기는 지정된 곳에, 쓰레기 배출을 줄이고
    if term == "막히" and re.search(r"기가\s*$", prefix):
        return True  # 기가막히게
    if term in ("아쉬", "아쉽", "아까운", "부족") and (
        _PRAISE_DEGREE_SUFFIX_RE.match(suffix) or _PRAISE_SHORT_PREFIX_RE.search(prefix)
    ):
        return True  # 떠나기 아쉬울 정도로, 하루로는 부족한, 보고 오기엔 아까운
    if term in ("아쉬", "아쉽", "힘들") and _LESS_PREFIX_RE.search(prefix):
        return True  # 덜 아쉬운, 덜 힘들게
    if term == "복잡" and _BUSY_LIFE_SUFFIX_RE.match(suffix):
        return True  # 복잡한 일상·도심을 벗어나
    if term == "불편" and _BODY_PREFIX_RE.search(prefix):
        return True  # 다리 불편한 부모님
    if term == "어렵" and _CANT_SKIP_PREFIX_RE.search(prefix):
        return True  # 먹거리도 빼놓기 어렵다
    if term == "완벽" and _TITLE_SUFFIX_RE.match(suffix):
        return True  # 완벽 가이드, 완벽 공략
    if term == "최고" and _TEMPERATURE_SUFFIX_RE.match(suffix):
        return True  # 날씨의 최고 20°, 최고기온 ('최고급 명품'은 칭찬이므로 유지)
    if term == "행복" and re.match(r"\s*놀이", suffix):
        return True  # '행복 놀이공간' 같은 시설 이름
    return False


def _to_utf16_offset(text: str, py_index: int) -> int:
    """Python str 인덱스를 JavaScript UTF-16 code unit 인덱스로 변환한다."""
    return len(text[:py_index].encode("utf-16-le")) // 2


def _is_false_positive(term: str, text: str, start: int, end: int) -> bool:
    """부분 문자열·동음이의어 오매칭 여부를 판별한다."""
    prefix = text[:start]
    suffix = text[end:]

    if _is_context_false_positive(term, prefix, suffix):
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
        # '큰 사고 없이'는 부정 아님. '접촉사고', '사고가 날 뻔', '사고 위험'처럼 사고 맥락일 때만 부정.
        if _NO_ACCIDENT_SUFFIX_RE.match(suffix):
            return True
        if not (_ACCIDENT_PREFIX_RE.search(prefix) or _ACCIDENT_SUFFIX_RE.match(suffix)):
            return True
    elif term == "품절":
        if _NO_SOLDOUT_SUFFIX_RE.match(suffix):
            return True
    elif term in ("할수가 없었", "할 수가 없었", "할 수 없었", "할수 없었"):
        # '말할 수 없었던 감동', '상상할 수 없었던 규모' 같은 칭찬 관용구 차단
        if _PRAISE_CANNOT_PREFIX_RE.search(prefix):
            return True
    elif term == "정신이 없":
        # '정신이 없을 정도로 재밌었어요' 같은 강조 표현 차단
        if _DEGREE_SUFFIX_RE.match(suffix):
            return True
    elif term in ("없어", "없었", "없다", "없습니다"):
        # '입장료가 없어요', '걱정 없이', '불편 없어' 등 긍정/무료 맥락 차단
        if _FREE_NO_PREFIX_RE.search(prefix[-14:]):
            return True
    return False


_PIPELINE_SENTIMENT = {"긍정": "positive", "부정": "negative", "중립": "neutral"}


def score_sentence_for_pipeline(text: str):
    """적재 파이프라인용 판정: analyze_sentence와 같은 규칙으로
    (positive|negative|neutral, 점수, 등급, 근거 토큰)을 반환한다.
    새 축제를 적재할 때도 화면의 실시간 분석과 DB 라벨이 같은 사전을 쓰도록 이 함수만 사용한다."""
    r = analyze_sentence(text)
    return _PIPELINE_SENTIMENT[r["sentiment"]], r["sentiment_score"], r["sentiment_level"], r["matched_tokens"]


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

    # 4) v1.4: 부정 점수 문장이면서 실제 경험 불만 없이 순수 팁·사전 안내인 경우 중립 예외 처리
    if total_score < 0:
        m_tip = _TIP_ADVISORY_RE.search(text)
        if m_tip and not _REAL_COMPLAINT_GUARD_RE.search(text):
            ts, te = m_tip.start(), m_tip.end()
            tip_text = m_tip.group(0)
            return {
                "sentiment": "중립",
                "sentiment_score": 0,
                "sentiment_level": "중립(팁·안내예외)",
                "matched_tokens": f"{tip_text}(0:팁예외)",
                "highlights": [{
                    "start": _to_utf16_offset(text, ts),
                    "end": _to_utf16_offset(text, te),
                    "text": tip_text,
                    "term": tip_text,
                    "polarity": "중립",
                    "score": 0,
                    "rule": "tip_exception",
                }],
            }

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


def enrich_review_rows(rows):
    """Return UI highlights with each review, without changing its stored DB label or score."""
    enriched = []
    for row in rows:
        analysis = analyze_sentence(row.get("content") or "")
        enriched.append({
            **row,
            "highlights": analysis["highlights"],
            "analysis_score": analysis["sentiment_score"],
            "highlight_analysis_version": LEXICON_VERSION,
        })
    return enriched


def register_analytics(app, get_cursor, optional_auth_user_id, guest_review_limit=10, review_access_limited=None):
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
        review_limited = review_access_limited(auth_user_id) if review_access_limited else auth_user_id is None
        if review_limited:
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
            "review_limited": review_limited,
            "accessible_total": min(total, guest_review_limit) if review_limited else total,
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
