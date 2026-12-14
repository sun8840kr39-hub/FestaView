"""담양 대나무축제 전체 후기(244건) KNU 5단계 감성 사전(backend/analytics.py) 분석 + DB 적재 SQL 생성 파이프라인.

상주 3개 축제(run_sangju_merged_pipeline.py)와 완전히 동일한 감성 사전·이중부정·안내예외·PII 마스킹 규칙을 적용하여
긍정·부정 전체 문장, 4대 운영 항목, DB 기준 12개 세부 태그(tag_id)를 산출한다.
"""
import json
import os
import sys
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

# 감성 사전·이중부정·안내예외는 backend/analytics.py 한 곳에서만 관리한다.
# (축제마다 사본을 두면 새 축제 적재 시 화면 실시간 분석과 DB 라벨이 어긋난다.)
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import analytics as _lexicon  # noqa: E402

FALSE_NEG_GUIDES = list(_lexicon.FALSE_NEG_GUIDES)
SENTIMENT_LEXICON = dict(_lexicon.SENTIMENT_LEXICON)
DOUBLE_NEG_LEXICON = {name: (None, score) for name, _pattern, score in _lexicon.DOUBLE_NEG_RULES}

def is_promo(text):
    return any(p in text for p in PROMO_PATTERNS)

def split_sentences(text):
    parts = re.split(r"(?<=[.!?])\s+|\n+|(?<=[다요죠])\s+", text)
    return [p.strip() for p in parts if 12 <= len(p.strip()) <= 260]

def score_sentiment(sent):
    """문장 감성 판정 → (positive|negative|neutral, 점수, 등급, 근거 토큰). backend/analytics.py와 동일 규칙."""
    return _lexicon.score_sentence_for_pipeline(sent)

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
        f"--       KNU 5단계 감성 사전({_lexicon.LEXICON_VERSION}) 기반 긍정+부정 전체 {len(out_df)}건 + 12개 세부 태그로 교체",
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
