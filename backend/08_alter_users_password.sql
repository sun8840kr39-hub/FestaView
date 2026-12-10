SET NAMES utf8mb4;
USE festival_review;

-- 08_alter_users_password.sql (2026-12-09)
-- 회원가입·로그인 API용으로 users 테이블에 비밀번호 해시 컬럼 1개를 추가한다. (스키마 변경은 이것 하나)
-- · NULL 허용: 기존 데모 회원 4명과 소셜 가입자는 비밀번호가 없음
-- · 평문 비밀번호는 저장하지 않음. Flask에서 werkzeug.security.generate_password_hash로 만든 값만 저장
-- · 이미 컬럼이 있으면 아무것도 하지 않으므로 여러 번 실행해도 안전함
-- · 12/9 이후 01_create_tables.sql로 새로 만든 DB에는 이미 들어 있음

SET @has_col := (SELECT COUNT(*) FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = 'festival_review' AND TABLE_NAME = 'users' AND COLUMN_NAME = 'password_hash');
SET @ddl := IF(@has_col = 0,
  'ALTER TABLE users ADD COLUMN password_hash VARCHAR(255) NULL COMMENT ''비밀번호 해시(werkzeug). 소셜·데모 계정은 NULL'' AFTER email',
  'SELECT ''password_hash 컬럼이 이미 있습니다'' AS 안내');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 확인: password_hash가 email 다음(3번째)에 보이면 정상
SELECT ORDINAL_POSITION AS No, COLUMN_NAME AS 컬럼명, COLUMN_TYPE AS 자료형, IS_NULLABLE AS NULL허용
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = 'festival_review' AND TABLE_NAME = 'users'
ORDER BY ORDINAL_POSITION;
