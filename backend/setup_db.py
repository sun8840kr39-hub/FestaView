import os
import sys
import pymysql
from pymysql.constants import CLIENT
from dotenv import dotenv_values

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ENV_PATH = os.path.join(BASE_DIR, ".env")

if not os.path.exists(ENV_PATH):
    print("[ERROR] .env 파일이 없습니다! .env.example을 복사해 .env로 만들고 DB_PASSWORD를 입력해 주세요.")
    sys.exit(1)

cfg = dotenv_values(ENV_PATH)
host = cfg.get("DB_HOST", "127.0.0.1")
port = int(cfg.get("DB_PORT", "3306"))
user = cfg.get("DB_USER", "root")
password = cfg.get("DB_PASSWORD", "")
db_name = cfg.get("DB_NAME", "festival_review")

if not password or password == "여기에_MySQL_비밀번호":
    print("[ERROR] .env 파일의 DB_PASSWORD에 본인 MySQL 비밀번호를 입력해 주세요.")
    sys.exit(1)

SQL_FILES = [
    "01_create_tables.sql",
    "02_insert_base_data.sql",
    "03_insert_demo_data.sql",
    "04_insert_sangju_reviews.sql",
    "06_update_sangju_tags.sql",
    "08_alter_users_password.sql",
    "09_insert_sangju_official_docs_and_gap.sql",
    "10_add_doc_project_scope_and_action_state.sql",  # 문서 프로젝트 격리 + 작업 저장·복원 컬럼
    "11_update_demo_review_channels.sql",             # 가상 데모 리뷰 4채널 분산 (상주 실제 데이터는 그대로)
    "12_update_damyang_full_sentiment.sql",           # 담양대나무축제 915문장(긍정+부정)
    "13_cleanup_review_tags_and_dates.sql",           # 미분류 태그 보완 매핑 + 날짜 미상 NULL
    "14_add_review_analysis_columns.sql",             # reviews 감성 점수 컬럼 + analysis_runs
    "15_set_demo_user_passwords.sql",                 # 데모 계정 USER_0001~0003 로그인 비밀번호(해시)
]

# 특정 파일 실행 직전에 먼저 돌리는 준비 SQL (새 DB에서도 처음부터 끝까지 한 번에 되도록)
PRE_SQL = {
    # 01은 analysis_runs를 지우지 않으므로, 다시 돌릴 때 14번의 RUN_001 중복 INSERT를 막기 위해 먼저 삭제
    "02_insert_base_data.sql": "SET FOREIGN_KEY_CHECKS = 0; DROP TABLE IF EXISTS analysis_runs; SET FOREIGN_KEY_CHECKS = 1;",
    # 담양대나무축제 축제 행은 공용 DB에만 있고 SQL 파일에는 없어서, 12번(후기 915건) 전에 없으면 넣는다
    "12_update_damyang_full_sentiment.sql": (
        "INSERT IGNORE INTO festivals (festival_id, name, category, region, organizer, years_covered, analysis_period,"
        " valid_review_count, official_doc_count, is_primary_demo) VALUES"
        " ('FST_REAL_DY_01', '담양대나무축제', NULL, '전남 담양군', NULL, '2023~2026', '2023.02 ~ 2026.09', 0, 0, 0);"
    ),
}

# 이미 반영된 DB에서 다시 돌려도 멈추지 않도록, ALTER 계열 파일의 '이미 있음' 오류는 통과시킨다
ALREADY_APPLIED_OK = {
    "08_alter_users_password.sql": ("Duplicate column",),
    "10_add_doc_project_scope_and_action_state.sql": ("Duplicate column", "Duplicate key name", "Duplicate foreign key"),
}

conn = pymysql.connect(
    host=host,
    port=port,
    user=user,
    password=password,
    charset="utf8mb4",
    autocommit=True,
    client_flag=CLIENT.MULTI_STATEMENTS,
)

try:
    with conn.cursor() as cur:
        for fname in SQL_FILES:
            fpath = os.path.join(BASE_DIR, fname)
            with open(fpath, "r", encoding="utf-8-sig") as f:
                sql = f.read()
            if fname != "01_create_tables.sql":
                cur.execute(f"USE `{db_name}`;")
            try:
                if fname in PRE_SQL:
                    cur.execute(PRE_SQL[fname])
                    while cur.nextset():
                        pass
                cur.execute(sql)
                while cur.nextset():
                    pass
                print(f"[OK] {fname}")
            except Exception as e:
                if any(msg in str(e) for msg in ALREADY_APPLIED_OK.get(fname, ())):
                    print(f"[OK - already altered] {fname}")
                else:
                    print(f"[FAIL] {fname}: {type(e).__name__}: {e}")
                    sys.exit(1)

        cur.execute(f"USE `{db_name}`;")
        print("\n=== MySQL festival_review 적재 완료 ===")
        for t in ("festivals", "reviews", "raw_review_sentences", "official_docs", "projects", "actions", "analysis_runs"):
            cur.execute(f"SELECT COUNT(*) FROM `{t}`;")
            print(f"  {t:22s}: {cur.fetchone()[0]}")
finally:
    conn.close()
