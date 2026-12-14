import os
import sys
import re
import json
import pandas as pd

DIR = os.path.dirname(os.path.abspath(__file__))

# ---------------------------------------------------------
# 1. 상주축제_정리.ipynb 동일 로직으로 병합 및 정제
# ---------------------------------------------------------
COLS = ["festival_name", "channel", "post_date", "title", "content", "url"]

def clean_text(s):
    s = s.replace("\u200b", "")
    s = re.sub(r"[\w.+-]+@[\w-]+\.[\w.]+", "[이메일]", s)
    s = re.sub(r"(?<!\d)01[016789][-. ]?\d{3,4}[-. ]?\d{4}(?!\d)", "[전화번호]", s)
    return re.sub(r"\s+", " ", s).strip()

def clean_date(s):
    m = re.match(r"\s*(\d{4}|\d{2})\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})", s)
    if not m:
        return ""
    y, mo, day = m.groups()
    y = y if len(y) == 4 else "20" + y
    d = pd.to_datetime(f"{y}-{mo}-{day}", format="%Y-%m-%d", errors="coerce")
    return "" if pd.isna(d) else d.strftime("%Y-%m-%d")

def channel_of(url):
    if "blog.naver.com" in url:
        return "naver_blog"
    if "cafe.naver.com" in url:
        return "naver_cafe"
    if "map.kakao.com" in url:
        return "kakao_map"
    if "map.naver.com" in url:
        return "naver_map"
    return ""

def read_csv_safe(path):
    try:
        return pd.read_csv(path, dtype=str, encoding="utf-8-sig")
    except UnicodeDecodeError:
        return pd.read_csv(path, dtype=str, encoding="cp949")

frames = []
for fname in ["상주축제_입력.csv", "sangju_map_reviews.csv"]:
    fpath = os.path.join(DIR, fname)
    part = read_csv_safe(fpath).reindex(columns=COLS)
    part.index = [f"{fname} {i + 2}행" for i in range(len(part))]
    frames.append(part)

df = pd.concat(frames).reindex(columns=COLS).fillna("")
df = df[(df != "").any(axis=1)].copy()
df["url"] = df["url"].str.strip().str.replace("//m.", "//", regex=False)
found = df["url"].map(channel_of)
df["channel"] = found.where(found != "", df["channel"].str.strip())
df["post_date"] = df["post_date"].map(clean_date)
for c in ["festival_name", "title", "content"]:
    df[c] = df[c].map(clean_text)

need = df[COLS] == ""
need.loc[df["channel"].str.endswith("_map"), "title"] = False
bad = need.any(axis=1)
dup = ~bad & df.duplicated(["festival_name", "url", "content"])
merged = df[~bad & ~dup].copy()

merged_path = os.path.join(DIR, "상주축제_정리.csv")
merged.to_csv(merged_path, index=False, encoding="utf-8-sig")

# ---------------------------------------------------------
# 2. 홍보·기사·사전안내 제거 + 4대 항목 3단계 감성분석
# ---------------------------------------------------------
CATEGORY_RULES = {
    "CAT_PARKING": {
        "name": "주차",
        "safety_focus": True,
        "keywords": ["주차", "주차장", "셔틀", "셔틀버스", "교통", "정체", "차막힘", "차가 막", "진입", "출차", "갓길", "버스"],
        "tags": {
            "TAG_PARK_CONGESTION": ["혼잡", "막히", "정체", "차막힘", "대란", "밀리", "출차", "진입"],
            "TAG_PARK_SHORTAGE": ["주차 공간", "자리 없", "만차", "부족", "협소", "멀어", "갓길", "꽉 차"],
            "TAG_PARK_SAFETY": ["사고", "접촉사고", "위험", "보행자", "통제", "안전요원", "안내 부족", "유도"],
        },
    },
    "CAT_WAIT": {
        "name": "대기 줄",
        "safety_focus": True,
        "keywords": ["대기", "줄", "웨이팅", "기다리", "오래", "인파", "사람이 너무", "혼잡", "동선", "병목", "입장", "자리", "좌석", "점령", "시야"],
        "tags": {
            "TAG_WAIT_LONG": ["오래", "30분", "40분", "1시간", "길어", "웨이팅", "기다리"],
            "TAG_WAIT_CROWD_SAFETY": ["혼잡", "인파", "밀려", "병목", "위험", "안전", "통제", "동선", "엉키", "구조물", "시야"],
            "TAG_WAIT_GUIDE": ["안내", "표지판", "줄 서", "새치기", "질서", "점령", "못 앉"],
        },
    },
    "CAT_FOOD": {
        "name": "먹거리",
        "safety_focus": False,
        "keywords": ["먹거리", "푸드트럭", "음식", "식당", "가격", "비싸", "바가지", "맛", "위생", "곶감", "간식", "카페", "밥"],
        "tags": {
            "TAG_FOOD_PRICE": ["비싸", "바가지", "가격", "창렬", "가성비"],
            "TAG_FOOD_QUALITY": ["맛없", "식었", "별로", "위생", "질이", "부실", "평이"],
            "TAG_FOOD_SHORTAGE": ["품절", "재료 소진", "자리 없", "먹을 곳", "부족", "마감", "없다"],
        },
    },
    "CAT_BOOTH": {
        "name": "부스",
        "safety_focus": False,
        "keywords": ["부스", "체험", "프로그램", "공연", "화장실", "그늘", "쉼터", "벤치", "모자", "전시", "행사장", "시설", "볼거리", "볼 것", "볼게", "콘서트", "시스템", "운영", "컨텐츠", "쓰레기"],
        "tags": {
            "TAG_BOOTH_FACILITY": ["화장실", "그늘", "쉼터", "벤치", "더워", "추워", "쓰레기", "청결"],
            "TAG_BOOTH_CONTENT": ["볼거리 없", "볼 게", "볼게 없", "부실", "뻔하", "별로", "실망", "작년보다", "연관성", "특색 없"],
            "TAG_BOOTH_OPERATION": ["운영", "스태프", "불친절", "마감", "시간", "준비 부족", "엉망", "시스템"],
        },
    },
}

PROMO_PATTERNS = [
    "소정의 원고료", "원고료를 지급", "협찬을 받아", "협찬받아", "업체로부터 제공",
    "기자단", "서포터즈", "홍보단", "무상 제공", "체험단",
    "기사입력", "무단 전재", "문의해 주세요", "문의해주세요", "섭외가 가능",
    "가볼까 말까", "초대합니다", "열릴 예정", "진행될 예정", "관람 포인트를 정리",
    "부스에서 만당", "대표축제 취소", "안재민", "상주국민의소리", "상주문경로컬신문"
]

# 단순 안내·가정형 오분류 방지 예외 문구 (시윤님 검수 포인트 반영)
# 감성 사전·이중부정·안내예외는 backend/analytics.py 한 곳에서만 관리한다.
# (축제마다 사본을 두면 새 축제 적재 시 화면 실시간 분석과 DB 라벨이 어긋난다.)
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import analytics as _lexicon  # noqa: E402

FALSE_NEG_GUIDES = list(_lexicon.FALSE_NEG_GUIDES)
SENTIMENT_LEXICON = dict(_lexicon.SENTIMENT_LEXICON)
DOUBLE_NEG_LEXICON = {name: (None, score) for name, _pattern, score in _lexicon.DOUBLE_NEG_RULES}

# 감성 사전 CSV 자동 내보내기 (발표·검증용 근거 파일)
lex_rows = []
for term, sc in sorted(SENTIMENT_LEXICON.items(), key=lambda x: (-x[1], x[0])):
    pol = "강한 긍정" if sc == 2 else ("약한 긍정" if sc == 1 else ("약한 부정" if sc == -1 else "강한 부정"))
    lex_rows.append({"term": term, "score": sc, "polarity": pol, "rule_type": "기본 감성 사전"})
for dn, (_, sc) in DOUBLE_NEG_LEXICON.items():
    lex_rows.append({"term": dn, "score": sc, "polarity": "이중부정 반전(긍정)", "rule_type": "이중부정 예외"})
for fg in FALSE_NEG_GUIDES:
    lex_rows.append({"term": fg, "score": 0, "polarity": "중립(안내/가정 예외)", "rule_type": "오분류 방지 예외"})
pd.DataFrame(lex_rows).to_csv(os.path.join(DIR, "festival_sentiment_lexicon.csv"), index=False, encoding="utf-8-sig")

def is_promo(text):
    return any(p in text for p in PROMO_PATTERNS)

def split_sentences(text):
    parts = re.split(r"(?<=[.!?])\s+|\n+|(?<=[다요죠])\s+", text)
    return [p.strip() for p in parts if len(p.strip()) >= 8]

def score_sentiment(sent):
    """문장 감성 판정 → (positive|negative|neutral, 점수, 등급, 근거 토큰). backend/analytics.py와 동일 규칙."""
    return _lexicon.score_sentence_for_pipeline(sent)

raw_total = len(merged)
clean_df = merged[~merged["content"].apply(is_promo)].copy()
clean_df = clean_df[clean_df["content"].str.len() >= 10].copy()
filtered_promo_cnt = raw_total - len(clean_df)

rows = []
for _, r in clean_df.iterrows():
    for sent in split_sentences(r["content"]):
        matched_cats = [cid for cid, rule in CATEGORY_RULES.items() if any(kw in sent for kw in rule["keywords"])]
        if not matched_cats:
            continue
        sentiment, score, level, tokens_str = score_sentiment(sent)
        if sentiment == "neutral":
            continue
        for cid in matched_cats:
            tags = [tid for tid, kws in CATEGORY_RULES[cid]["tags"].items() if any(k in sent for k in kws)]
            rows.append({
                "festival_name": r["festival_name"],
                "channel": r["channel"],
                "post_date": r["post_date"],
                "category_id": cid,
                "category_name": CATEGORY_RULES[cid]["name"],
                "is_safety_category": CATEGORY_RULES[cid]["safety_focus"],
                "sentiment": sentiment,
                "sentiment_score": score,
                "sentiment_level": level,
                "matched_tokens": tokens_str,
                "tags": ",".join(tags) if tags else "TAG_GENERAL",
                "sentence": sent,
                "url": r["url"],
            })

sent_df = pd.DataFrame(rows)
out_sent = os.path.join(DIR, "sangju_merged_analysis_sentences.csv")
sent_df.to_csv(out_sent, index=False, encoding="utf-8-sig")

def agg_block(sub):
    tot = len(sub)
    neg = int((sub["sentiment"] == "negative").sum())
    pct = round(neg / tot * 100, 1) if tot else 0.0
    avg_sc = round(float(sub["sentiment_score"].mean()), 2) if tot else 0.0
    return {
        "total": tot,
        "negative": neg,
        "negative_pct": pct,
        "avg_sentiment_score": avg_sc,
        "display": f"전체 {tot}건 중 부정 {neg}건 ({pct}%)",
    }

summary = {
    "lexicon_size": {
        "base_terms": len(SENTIMENT_LEXICON),
        "double_neg_rules": len(DOUBLE_NEG_LEXICON),
        "neutral_guide_rules": len(FALSE_NEG_GUIDES),
        "total_rules": len(SENTIMENT_LEXICON) + len(DOUBLE_NEG_LEXICON) + len(FALSE_NEG_GUIDES),
    },
    "merged_raw_posts": raw_total,
    "filtered_promo_or_news_posts": filtered_promo_cnt,
    "clean_review_posts": len(clean_df),
    "clean_rate_pct": round(len(clean_df) / raw_total * 100, 1) if raw_total else 0.0,
    "posts_by_channel": clean_df["channel"].value_counts().to_dict(),
    "overall": agg_block(sent_df),
    "level_distribution": sent_df["sentiment_level"].value_counts().to_dict(),
    "by_category": {
        rule["name"]: agg_block(sent_df[sent_df["category_id"] == cid])
        for cid, rule in CATEGORY_RULES.items()
    },
    "by_channel": {
        str(ch): agg_block(sub) for ch, sub in sent_df.groupby("channel")
    },
    "by_festival": {
        str(fn): agg_block(sub) for fn, sub in sent_df.groupby("festival_name")
    },
}

out_json = os.path.join(DIR, "sangju_merged_analysis_summary.json")
with open(out_json, "w", encoding="utf-8") as f:
    json.dump(summary, f, ensure_ascii=False, indent=2)

print(f"[병합 완료] 저장 {len(merged)}건 (중복 제외 {int(dup.sum())}건, 확인 필요 {int(bad.sum())}건)")
print(json.dumps(summary, ensure_ascii=False, indent=2))
