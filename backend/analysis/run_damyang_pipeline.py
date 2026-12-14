"""담양 대나무축제 전체 후기(244건) KNU 5단계 감성 사전(90규칙) 분석 + DB 적재 SQL 생성 파이프라인.

상주 3개 축제(run_sangju_merged_pipeline.py)와 완전히 동일한 감성 사전·이중부정·안내예외·PII 마스킹 규칙을 적용하여
긍정·부정 전체 문장, 4대 운영 항목, DB 기준 12개 세부 태그(tag_id)를 산출한다.
"""
import json
import os
import re
import pandas as pd

DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(DIR)
RAW_PATH = r"C:\Users\양\.gemini\antigravity\scratch\festival-demo-data\upload_pack\damyang_bamboo_reviews_clean.csv"

# 1. 텍스트 정제 & PII 마스킹 (상주 파이프라인 동일 + \u200b 제거)
def clean_text(s):
    if not isinstance(s, str):
        return ""
    s = s.replace("\u200b", " ")
    s = re.sub(r"[\w.+-]+@[\w-]+\.[\w.]+", "[이메일]", s)
    s = re.sub(r"(?<!\d)01[016789][-. ]?\d{3,4}[-. ]?\d{4}(?!\d)", "[전화번호]", s)
    s = re.sub(r"(?<!\d)0\d{1,2}-\d{3,4}-\d{4}(?!\d)", "[전화번호]", s)
    return re.sub(r"\s+", " ", s).strip()

def clean_date(s):
    if not isinstance(s, str):
        return None
    m = re.search(r"(\d{4})\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})", s)
    if not m:
        return None
    y, mo, day = m.groups()
    d = pd.to_datetime(f"{y}-{mo}-{day}", format="%Y-%m-%d", errors="coerce")
    return None if pd.isna(d) else d.strftime("%Y-%m-%d")

# 2. 4대 운영 항목 + DB 12개 공식 tag_id 매핑
CATEGORY_RULES = {
    "CAT_PARKING": {
        "name": "주차",
        "keywords": ["주차", "주차장", "셔틀", "셔틀버스", "교통", "정체", "차막힘", "차가 막", "진입", "출차", "갓길", "버스"],
        "tags": {
            "TAG_PARK_JAM": ["혼잡", "막히", "정체", "차막힘", "대란", "밀리", "출차", "진입"],
            "TAG_PARK_SPACE": ["주차 공간", "자리 없", "만차", "부족", "협소", "멀어", "갓길", "꽉 차", "주차장"],
            "TAG_PARK_SAFETY": ["사고", "접촉사고", "위험", "보행자", "통제", "안전요원", "안내 부족", "유도"],
        },
    },
    "CAT_WAIT": {
        "name": "대기 줄",
        "keywords": ["대기", "줄", "웨이팅", "기다리", "오래", "인파", "사람이 너무", "혼잡", "동선", "병목", "입장", "좌석", "점령"],
        "tags": {
            "TAG_WAIT_LONG": ["오래", "30분", "40분", "1시간", "길어", "웨이팅", "기다리", "줄"],
            "TAG_WAIT_FLOW": ["혼잡", "인파", "밀려", "병목", "위험", "안전", "통제", "동선", "엉키", "복잡"],
            "TAG_WAIT_ENTRY": ["입장", "매표", "티켓", "안내", "표지판", "새치기", "질서"],
        },
    },
    "CAT_FOOD": {
        "name": "먹거리",
        "keywords": ["먹거리", "푸드트럭", "푸드코트", "음식", "식당", "가격", "비싸", "바가지", "맛", "위생", "대통밥", "국수", "간식", "카페", "밥", "아이스크림"],
        "tags": {
            "TAG_FOOD_PRICE": ["비싸", "바가지", "가격", "창렬", "가성비", "원"],
            "TAG_FOOD_QUALITY": ["맛", "맛있", "맛없", "식었", "별로", "위생", "질이", "부실", "청결"],
            "TAG_FOOD_SEAT": ["취식", "좌석", "테이블", "자리", "먹을 곳", "쉼터", "품절", "재료 소진", "부족"],
        },
    },
    "CAT_BOOTH": {
        "name": "부스",
        "keywords": ["부스", "체험", "프로그램", "공연", "화장실", "그늘", "쉼터", "벤치", "전시", "행사장", "시설", "볼거리", "볼 것", "볼게", "콘서트", "운영", "쓰레기", "죽녹원"],
        "tags": {
            "TAG_BOOTH_CROWD": ["혼잡", "복잡", "좁아", "밀집", "인파", "유모차", "사람이 많", "북적"],
            "TAG_BOOTH_GUIDE": ["안내", "표지판", "배치도", "지도", "찾기", "위치", "화장실", "그늘", "쉼터", "벤치", "쓰레기"],
            "TAG_BOOTH_PROG": ["체험", "프로그램", "공연", "볼거리", "부실", "재미", "재밌", "운영", "스태프", "마감", "실망", "전시"],
        },
    },
}

PROMO_PATTERNS = [
    "소정의 원고료", "원고료를 지급", "협찬을 받아", "협찬받아", "업체로부터 제공",
    "기자단", "서포터즈", "홍보단", "무상 제공", "체험단",
    "기사입력", "무단 전재", "문의해 주세요", "문의해주세요", "섭외가 가능",
    "초대합니다", "열릴 예정", "진행될 예정", "관람 포인트를 정리",
]

FALSE_NEG_GUIDES = [
    "놓치면 아쉬", "놓치면 아쉽", "혼잡할 수 있", "불편할 수 있", "복잡할 수 있",
    "부족할 수 있", "아쉬움을 남길 뻔", "걱정은 덜어", "불편함 없이", "최소화",
    "만전을 기해", "중요합니다", "검토될 예정", "반영하기로",
]

# KNU 5단계 감성 사전 (상주 파이프라인과 100% 동일 90규칙)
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

DOUBLE_NEG_LEXICON = {
    "불편하지 않": ("불편", 2),
    "아쉽지 않": ("아쉽", 1),
    "부족하지 않": ("부족", 1),
    "막히지 않": ("막히", 2),
    "기다리지 않": ("기다리", 2),
    "비싸지 않": ("비싸", 1),
    "비싸진않": ("비싸", 1),
    "위험하지 않": ("위험", 2),
}

def is_promo(text):
    return any(p in text for p in PROMO_PATTERNS)

def split_sentences(text):
    parts = re.split(r"(?<=[.!?])\s+|\n+|(?<=[다요죠])\s+", text)
    return [p.strip() for p in parts if 12 <= len(p.strip()) <= 260]

def score_sentiment(sent):
    for fg in FALSE_NEG_GUIDES:
        if fg in sent:
            return "neutral", 0, "중립(안내예외)", f"{fg}(0:예외)"
    matched, suppressed, total_score = [], set(), 0
    for dn, (neg_root, pos_sc) in DOUBLE_NEG_LEXICON.items():
        if dn in sent:
            total_score += pos_sc
            suppressed.add(neg_root)
            matched.append(f"{dn}(+{pos_sc}:이중부정)")
    norm_sent = sent.replace("정체성", "")
    for term, sc in SENTIMENT_LEXICON.items():
        if term in suppressed:
            continue
        if term in norm_sent:
            total_score += sc
            matched.append(f"{term}({'+' if sc > 0 else ''}{sc})")
    if total_score >= 2:
        return "positive", total_score, "강한 긍정", ", ".join(matched)
    if total_score == 1:
        return "positive", total_score, "약한 긍정", ", ".join(matched)
    if total_score <= -2:
        return "negative", total_score, "강한 부정", ", ".join(matched)
    if total_score == -1:
        return "negative", total_score, "약한 부정", ", ".join(matched)
    return "neutral", 0, "중립", ", ".join(matched)

def main():
    df = pd.read_csv(RAW_PATH, dtype=str, encoding="utf-8-sig").fillna("")
    # 광고여부 == False 만 사용 + 홍보문구 제거
    raw_total = len(df)
    df = df[df["광고여부"].str.lower() != "true"].copy()
    df["clean_content"] = df["본문"].map(clean_text)
    df["post_date"] = df["작성일"].map(clean_date)
    df = df[~df["clean_content"].apply(is_promo)].copy()
    df = df[df["clean_content"].str.len() >= 20].copy()

    rows = []
    seen = set()
    for _, r in df.iterrows():
        for sent in split_sentences(r["clean_content"]):
            if sent in seen:
                continue
            # 연락처/영업시간/해시태그 덩어리 제외
            if sent.count("#") >= 3 or "영업시간" in sent or "라스트오더" in sent:
                continue
            matched_cats = [cid for cid, rule in CATEGORY_RULES.items() if any(kw in sent for kw in rule["keywords"])]
            if not matched_cats:
                continue
            sentiment, score, level, tokens_str = score_sentiment(sent)
            if sentiment == "neutral":
                continue
            seen.add(sent)
            # 대표 카테고리 1개 선택 (키워드 매칭 수 최다)
            best_cid = max(matched_cats, key=lambda c: sum(1 for kw in CATEGORY_RULES[c]["keywords"] if kw in sent))
            tag_scores = {tid: sum(1 for k in kws if k in sent) for tid, kws in CATEGORY_RULES[best_cid]["tags"].items()}
            best_tid = max(tag_scores, key=tag_scores.get)
            tag_id = best_tid if tag_scores[best_tid] > 0 else None
            rows.append({
                "festival_id": "FST_REAL_DY_01",
                "festival_name": "담양대나무축제",
                "source": "네이버 블로그",
                "post_date": r["post_date"] or "",
                "year": int(r["post_date"][:4]) if r["post_date"] else 2025,
                "category_id": best_cid,
                "category_name": CATEGORY_RULES[best_cid]["name"],
                "tag_id": tag_id or "",
                "sentiment": "긍정" if sentiment == "positive" else "부정",
                "sentiment_score": score,
                "sentiment_level": level,
                "matched_tokens": tokens_str,
                "sentence": sent,
                "url": r["URL"].strip(),
            })

    out_df = pd.DataFrame(rows)
    out_csv = os.path.join(DIR, "damyang_analysis_sentences.csv")
    out_df.to_csv(out_csv, index=False, encoding="utf-8-sig")

    def agg(sub):
        tot = len(sub)
        neg = int((sub["sentiment"] == "부정").sum())
        pos = int((sub["sentiment"] == "긍정").sum())
        return {
            "total": tot, "positive": pos, "negative": neg,
            "positive_pct": round(pos / tot * 100, 1) if tot else 0.0,
            "negative_pct": round(neg / tot * 100, 1) if tot else 0.0,
            "avg_score": round(float(sub["sentiment_score"].mean()), 2) if tot else 0.0,
        }

    summary = {
        "festival_id": "FST_REAL_DY_01",
        "festival_name": "담양대나무축제",
        "raw_posts": raw_total,
        "clean_posts": len(df),
        "overall": agg(out_df),
        "by_category": {
            rule["name"]: agg(out_df[out_df["category_id"] == cid])
            for cid, rule in CATEGORY_RULES.items()
        },
        "tagged_count": int((out_df["tag_id"] != "").sum()),
    }
    with open(os.path.join(DIR, "damyang_analysis_summary.json"), "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)

    # SQL 생성 (12_update_damyang_full_sentiment.sql)
    def esc(val):
        return "'" + str(val).replace("\\", "\\\\").replace("'", "''") + "'"

    sql_lines = [
        "-- ============================================================================",
        "-- 12_update_damyang_full_sentiment.sql",
        "-- 목적: 담양대나무축제(FST_REAL_DY_01)를 기존 부정 전용 148건에서",
        f"--       KNU 5단계 감성 사전(90규칙) 기반 긍정+부정 전체 {len(out_df)}건 + 12개 세부 태그로 교체",
        "-- ============================================================================",
        "DELETE FROM reviews WHERE festival_id = 'FST_REAL_DY_01';",
        "",
        "INSERT INTO reviews (review_id, festival_id, year, source, category_id, tag_id, sentiment, content, created_at) VALUES",
    ]
    val_rows = []
    for idx, r in enumerate(out_df.itertuples(index=False), start=1):
        rid = f"REV_DY_{idx:04d}"
        tid = esc(r.tag_id) if r.tag_id else "NULL"
        dt_sql = esc(r.post_date) if r.post_date else "NULL"
        val_rows.append(
            f"({esc(rid)}, 'FST_REAL_DY_01', {int(r.year)}, {esc(r.source)}, "
            f"{esc(r.category_id)}, {tid}, {esc(r.sentiment)}, {esc(r.sentence)}, {dt_sql})"
        )
    sql_lines.append(",\n".join(val_rows) + ";")
    sql_lines.append("")
    sql_lines.append(
        f"UPDATE festivals SET valid_review_count = {len(out_df)} WHERE festival_id = 'FST_REAL_DY_01';"
    )
    sql_path = os.path.join(BACKEND_DIR, "12_update_damyang_full_sentiment.sql")
    with open(sql_path, "w", encoding="utf-8") as f:
        f.write("\n".join(sql_lines) + "\n")

    print(json.dumps(summary, ensure_ascii=False, indent=2))
    print(f"SQL_WRITTEN: {sql_path} ({len(out_df)} rows)")

if __name__ == "__main__":
    main()
