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

LEXICON_VERSION = "KNU-5pt-v1.2"
SENTIMENTS = ("긍정", "부정")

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
_FREE_NO_PREFIX_RE = re.compile(
    r"(입장료|주차비|체험비|참가비|이용료|요금|비용|걱정|부담|문제|불편|부족함|후회|손색|무리|지장|아쉬움)"
    r"(가|이|도|은|는|을|를|\s){0,3}$"
)
_BUY_SAGO_PREFIX_RE = re.compile(r"(도|를|을|거|것|많이|잔뜩|하나|둘)\s+$")


def _to_utf16_offset(text: str, py_index: int) -> int:
    """Python str 인덱스를 JavaScript UTF-16 code unit 인덱스로 변환한다."""
    return len(text[:py_index].encode("utf-16-le")) // 2


def _is_false_positive(term: str, text: str, start: int, end: int) -> bool:
    """부분 문자열·동음이의어 오매칭 여부를 판별한다."""
    prefix = text[:start]
    suffix = text[end:]

    if term == "별로":
        # '시간대별로', '지역별로', '종류별로' 등 앞 음절에 붙은 조사/접미사 차단
        if start > 0 and "가" <= text[start - 1] <= "힣":
            return True
    elif term == "정체":
        # '정체성', '정체불명', '행정체계' 차단
        if suffix.startswith(("성", "불명")) or (prefix.endswith("행") and suffix.startswith("계")):
            return True
    elif term == "사고":
        # '곶감도 사고', '간식을 사고', '사고싶다' 차단
        if suffix.startswith("싶") or _BUY_SAGO_PREFIX_RE.search(prefix):
            return True
    elif term in ("없어", "없었", "없다", "없습니다"):
        # '입장료가 없어요', '걱정 없이', '불편 없어' 등 긍정/무료 맥락 차단
        if _FREE_NO_PREFIX_RE.search(prefix[-14:]):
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

    app.register_blueprint(bp)
