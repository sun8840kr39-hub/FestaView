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
]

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
                cur.execute(sql)
                while cur.nextset():
                    pass
                print(f"[OK] {fname}")
            except Exception as e:
                if fname == "08_alter_users_password.sql" and "Duplicate column" in str(e):
                    print(f"[OK - already altered] {fname}")
                else:
                    print(f"[FAIL] {fname}: {type(e).__name__}: {e}")
                    sys.exit(1)

        cur.execute(f"USE `{db_name}`;")
        print("\n=== MySQL festival_review 적재 완료 ===")
        for t in ("festivals", "reviews", "raw_review_sentences", "official_docs", "projects", "actions"):
            cur.execute(f"SELECT COUNT(*) FROM `{t}`;")
            print(f"  {t:22s}: {cur.fetchone()[0]}")
finally:
    conn.close()
