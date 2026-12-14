"""Register the team's Damyang CSV without changing existing festival data.

Run from backend with its virtualenv. One transaction; conflicts abort.
"""
import csv
import re
from datetime import date
from pathlib import Path
from app import get_cursor

FID = 'FST_REAL_DY_01'
path = Path(__file__).resolve().parent / 'analysis/damyang_bamboo_negative_painpoints_v2.csv'
rows = list(csv.DictReader(path.open(encoding='utf-8-sig', newline='')))
assert len(rows) == 148
prepared = []
for i, row in enumerate(rows, 1):
    category = re.search(r'\((CAT_[A-Z]+)\)', row['개선영역']).group(1)
    match = re.match(r'(\d{4})\.\s*(\d+)\.\s*(\d+)', row['작성일'])
    dt = date(*map(int, match.groups())) if match else None
    prepared.append((f'REV_DY_{i:04d}', category, dt, row))
dates = [r[2] for r in prepared if r[2] is not None]
with get_cursor(commit=True) as cur:
    cur.execute('SELECT festival_id FROM festivals WHERE festival_id=%s OR name=%s FOR UPDATE', (FID, '담양대나무축제'))
    existing = cur.fetchall()
    if existing:
        raise RuntimeError('Damyang already registered; aborting without changes.')
    cur.execute("SELECT COUNT(*) AS n FROM reviews WHERE review_id LIKE 'REV_DY_%'")
    assert cur.fetchone()['n'] == 0, 'Review ID collision'
    cur.execute('INSERT INTO festivals (festival_id,name,region,years_covered,analysis_period,valid_review_count,official_doc_count,is_primary_demo) VALUES (%s,%s,%s,%s,%s,%s,0,0)',
                (FID, '담양대나무축제', '전남 담양', f'{min(dates).year}~{max(dates).year}', f'{min(dates):%Y.%m} ~ {max(dates):%Y.%m}', len(rows)))
    for rid, category, dt, row in prepared:
        cur.execute('INSERT INTO reviews (review_id,festival_id,year,source,category_id,tag_id,sentiment,content,created_at,is_demo_public) VALUES (%s,%s,%s,%s,%s,NULL,%s,%s,%s,1)',
                    (rid,FID,dt.year if dt else None,'네이버 블로그',category,'부정',row['문장'],dt))
        cur.execute('INSERT INTO raw_review_sentences (review_id,festival_name,channel,post_date,category_id,sentiment,raw_tags,sentence,url,load_note) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)',
                    (rid,'담양대나무축제','네이버 블로그',dt,category,'negative',row['감지단어'],row['문장'],row['URL'],f"부정 선별 자료 · 원본 톤: {row['톤구분']} · 세부 태그 미분류"))
    cur.execute('SELECT COUNT(*) AS n FROM reviews WHERE festival_id=%s', (FID,))
    assert cur.fetchone()['n'] == 148
print('Registered FST_REAL_DY_01: 148 reviews + 148 original source rows; existing festivals unchanged.')

