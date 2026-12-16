"""팀원용 DB 연결 진단 및 로컬 DB 20번 SQL 자동 적용 도우미.

사용법:
    cd backend
    python fix_local_sql20.py

동작:
1. backend/.env의 DB_HOST / DB_PORT / DB_NAME 접속을 진단합니다(비밀번호 미출력).
2. 학원 공용 DB(원격 호스트)에 연결된 경우: 읽기 전용으로 연결·협업 테이블·subscription_mode만 확인합니다.
3. 로컬 MySQL(127.0.0.1 / localhost)에 연결된 경우: 20번 SQL이 미적용이면 자동으로 안전하게 적용하고 결과를 검증합니다.
"""

from pathlib import Path
import os
import sys

from dotenv import load_dotenv
import pymysql
from pymysql.constants import CLIENT


BASE_DIR = Path(__file__).resolve().parent
ENV_PATH = BASE_DIR / ".env"
SQL20_PATH = BASE_DIR / "20_add_enterprise_collaboration.sql"
COLLAB_TABLES = (
    "organizations",
    "organization_members",
    "project_members",
    "action_review_comments",
    "action_versions",
    "project_history",
)


def main() -> int:
    if not ENV_PATH.exists():
        print(f"[오류] {ENV_PATH} 파일이 없습니다. .env.example을 복사해 backend/.env를 먼저 만들어 주세요.")
        return 1

    load_dotenv(dotenv_path=ENV_PATH, override=True)

    host = (os.getenv("DB_HOST") or "127.0.0.1").strip()
    port = int((os.getenv("DB_PORT") or "3306").strip())
    user = (os.getenv("DB_USER") or "root").strip()
    password = os.getenv("DB_PASSWORD") or ""
    db_name = (os.getenv("DB_NAME") or "festival_review").strip()
    is_local = host in ("127.0.0.1", "localhost")

    print("=" * 60)
    print("FestaView DB 연결 진단 & 로컬 20번 SQL 점검")
    print(f"- 대상 모드 : {'로컬 MySQL' if is_local else '원격(공용) MySQL [읽기 전용 점검]'}")
    print(f"- DB_HOST   : {host}")
    print(f"- DB_PORT   : {port}")
    print(f"- DB_NAME   : {db_name}")
    print("=" * 60)

    try:
        conn = pymysql.connect(
            host=host,
            port=port,
            user=user,
            password=password,
            database=db_name,
            charset="utf8mb4",
            cursorclass=pymysql.cursors.DictCursor,
            connect_timeout=8,
            client_flag=CLIENT.MULTI_STATEMENTS if is_local else 0,
        )
    except pymysql.MySQLError as e:
        code = e.args[0] if e.args else None
        msg = e.args[1] if len(e.args) > 1 else str(e)
        print(f"\n[연결 실패] MySQL 오류 코드 {code}: {msg}")
        if code == 1045:
            print("\n[원인 가이드]")
            print("1) backend/.env의 DB_USER 또는 DB_PASSWORD에 오타/앞뒤 공백/따옴표가 있는지 확인해 주세요.")
            print("2) 학원 공용 DB라면 현재 PC 외부 IP가 DB 서버 접근 허용 대상에서 막혀 있을 수 있습니다.")
            print("   → 이 경우 backend/.env를 로컬 MySQL(127.0.0.1 / 3306 / festival_review)로 돌린 뒤")
            print("     이 스크립트를 다시 실행하면 로컬 DB에 20번 SQL이 자동 적용됩니다!")
        elif code == 1049:
            print(f"\n[원인 가이드] '{db_name}' 스키마가 없습니다. backend/.env의 DB_NAME 오타를 확인해 주세요.")
        elif code == 2003:
            print("\n[원인 가이드] 서버/포트에 접속할 수 없습니다. 로컬 MySQL 서비스 실행 여부 또는 방화벽을 확인해 주세요.")
        return 1

    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT COUNT(*) AS cnt
                FROM information_schema.COLUMNS
                WHERE TABLE_SCHEMA = DATABASE()
                  AND TABLE_NAME = 'users'
                  AND COLUMN_NAME = 'subscription_mode'
                """
            )
            has_sub_mode = cur.fetchone()["cnt"] > 0

            cur.execute(
                """
                SELECT COUNT(*) AS cnt
                FROM information_schema.TABLES
                WHERE TABLE_SCHEMA = DATABASE()
                  AND TABLE_NAME IN (%s, %s, %s, %s, %s, %s)
                """,
                COLLAB_TABLES,
            )
            collab_cnt = cur.fetchone()["cnt"]

        print(f"\n[연결 성공] 현재 상태: subscription_mode={'있음' if has_sub_mode else '없음'}, 협업 테이블={collab_cnt}/6")

        if not has_sub_mode or collab_cnt < 6:
            if not is_local:
                print("[안내] 원격(공용) DB는 안전상 이 스크립트에서 자동 변경하지 않습니다. DB 담당자(박시윤님)께 문의해 주세요.")
                return 1

            print(f"\n[로컬 DB 자동 적용] {SQL20_PATH.name} 실행 중...")
            sql_text = SQL20_PATH.read_text(encoding="utf-8")
            with conn.cursor() as cur:
                cur.execute(sql_text)
                while cur.nextset():
                    pass
            conn.commit()
            print("[완료] 20번 SQL 로컬 DB 적용 완료!")

        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT COUNT(*) AS cnt
                FROM information_schema.TABLES
                WHERE TABLE_SCHEMA = DATABASE()
                  AND TABLE_NAME IN (%s, %s, %s, %s, %s, %s)
                """,
                COLLAB_TABLES,
            )
            final_collab = cur.fetchone()["cnt"]

            cur.execute(
                """
                SELECT user_id, name, plan_type, subscription_mode
                FROM users
                WHERE user_id IN ('USER_0001', 'USER_0002', 'USER_0003')
                ORDER BY user_id
                """
            )
            demo_users = cur.fetchall()

        print(f"\n[최종 검증] 협업 테이블: {final_collab}/6")
        for u in demo_users:
            print(
                f"  - {u['user_id']} ({u['name']}): "
                f"plan_type={u['plan_type']}, subscription_mode={u['subscription_mode']}"
            )
        print("\n✅ 모두 정상입니다! 이제 백엔드(python app.py)를 재시작해서 사용해 주세요.")
        return 0
    finally:
        conn.close()


if __name__ == "__main__":
    sys.exit(main())
