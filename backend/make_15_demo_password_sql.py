"""
15_set_demo_user_passwords.sql 생성기 (데모 계정 USER_0001~0003 로그인 비밀번호)

사용법:  python make_15_demo_password_sql.py
  → 비밀번호를 입력하면(화면에 안 보임) werkzeug 해시로 바꿔 15번 SQL을 다시 만든다.
  · 평문 비밀번호는 파일·저장소 어디에도 남기지 않는다. 팀원에게는 카톡/노션 등 내부로만 공유.
  · app.py 로그인(check_password_hash)과 같은 werkzeug generate_password_hash를 사용한다.
"""
import getpass
import os
import sys

from werkzeug.security import generate_password_hash

DEMO_USERS = ["USER_0001", "USER_0002", "USER_0003"]  # USER_0004(무료 회원)는 비밀번호 없이 둠
OUT_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "15_set_demo_user_passwords.sql")


def main():
    pw = getpass.getpass("데모 계정 공통 비밀번호(8자 이상): ")
    if len(pw) < 8:
        sys.exit("[ERROR] 8자 이상으로 입력해 주세요.")
    if pw != getpass.getpass("한 번 더 입력: "):
        sys.exit("[ERROR] 두 번 입력한 비밀번호가 다릅니다.")

    lines = [
        "-- ============================================================================",
        "-- 15_set_demo_user_passwords.sql",
        "-- 목적: 시연용 데모 계정 USER_0001~0003에 로그인 비밀번호(werkzeug 해시) 설정",
        "--       → 이메일+비밀번호로 /api/auth/login 로그인 가능",
        "-- · 평문 비밀번호는 이 파일·저장소에 없음 (팀 내부로만 공유)",
        "-- · 비밀번호를 바꾸려면: python make_15_demo_password_sql.py 로 이 파일을 다시 만들기",
        "-- · 여러 번 실행해도 안전 (같은 값으로 덮어씀). USER_0004는 건드리지 않음",
        "-- · DB 이름을 고정하지 않음 → 실행 전 Workbench에서 대상 스키마를 선택(USE)할 것",
        "-- ============================================================================",
        "",
    ]
    for uid in DEMO_USERS:
        h = generate_password_hash(pw)  # 계정마다 salt가 달라 해시값도 다름
        lines.append(f"UPDATE users SET password_hash = '{h}' WHERE user_id = '{uid}';")
    lines += [
        "",
        "-- 확인: 3명 모두 '설정됨'이면 정상",
        "SELECT user_id, email, auth_provider,",
        "       IF(password_hash IS NULL, '없음', '설정됨') AS 비밀번호",
        "FROM users WHERE user_id IN ('USER_0001', 'USER_0002', 'USER_0003', 'USER_0004')",
        "ORDER BY user_id;",
        "",
    ]
    with open(OUT_PATH, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines))
    print(f"[OK] {os.path.basename(OUT_PATH)} 생성 완료")


if __name__ == "__main__":
    main()
