SET NAMES utf8mb4;
USE festival_review;

-- 07_verify_schema.sql : 실제 DB 구조를 테이블 명세서(v1.0)와 같은 형식으로 조회
-- 결과를 명세서 표와 나란히 놓고 비교하면 됨 (2026-12-09 기준 9개 테이블 74개 컬럼, 차이 0건. 08 적용 후)

-- (1) 테이블별 컬럼 수: users 9 / categories 4 / tags 4 / festivals 10 / reviews 10 / official_docs 7 / projects 7 / actions 11 / raw_review_sentences 12
SELECT TABLE_NAME AS 테이블, COUNT(*) AS 컬럼수
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = 'festival_review' AND TABLE_NAME IN ('users','categories','tags','festivals','reviews','official_docs','projects','actions','raw_review_sentences')
GROUP BY TABLE_NAME ORDER BY TABLE_NAME;

-- (2) 컬럼 상세: 명세서의 No / 컬럼명 / 자료형 / PK·FK / NN / 기본값과 같은 순서
SELECT c.TABLE_NAME AS 테이블, c.ORDINAL_POSITION AS No, c.COLUMN_NAME AS 컬럼명, UPPER(c.COLUMN_TYPE) AS 자료형,
       CONCAT_WS(', ',
         IF(c.COLUMN_KEY = 'PRI', 'PK', NULL),
         IF(EXISTS (SELECT 1 FROM information_schema.KEY_COLUMN_USAGE k
                    WHERE k.TABLE_SCHEMA = c.TABLE_SCHEMA AND k.TABLE_NAME = c.TABLE_NAME
                      AND k.COLUMN_NAME = c.COLUMN_NAME AND k.REFERENCED_TABLE_NAME IS NOT NULL), 'FK', NULL)) AS `PK/FK`,
       IF(c.IS_NULLABLE = 'NO', 'Y', '') AS NN,
       c.COLUMN_DEFAULT AS 기본값, c.EXTRA AS 기타
FROM information_schema.COLUMNS c
WHERE c.TABLE_SCHEMA = 'festival_review' AND c.TABLE_NAME IN ('users','categories','tags','festivals','reviews','official_docs','projects','actions','raw_review_sentences')
ORDER BY c.TABLE_NAME, c.ORDINAL_POSITION;

-- (3) FK 참조 관계 (11개)
SELECT TABLE_NAME AS 테이블, COLUMN_NAME AS 컬럼, REFERENCED_TABLE_NAME AS 참조테이블, REFERENCED_COLUMN_NAME AS 참조컬럼
FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = 'festival_review' AND REFERENCED_TABLE_NAME IS NOT NULL AND TABLE_NAME IN ('users','categories','tags','festivals','reviews','official_docs','projects','actions','raw_review_sentences')
ORDER BY TABLE_NAME, COLUMN_NAME;

-- (4) 9개 외의 테이블이 있는지 확인. 결과가 비어 있어야 정상.
--     member, festival, review 등이 나오면 12/8 오전의 옛 초안(create_tables_mysql.sql)을 실행해서 남은 테이블이다.
--     지금 웹서비스에서는 쓰지 않으므로 지워도 된다(지우기 전에 필요한 데이터가 없는지 확인할 것).
SELECT TABLE_NAME AS 명세서에_없는_테이블
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'festival_review'
  AND TABLE_NAME NOT IN ('users','categories','tags','festivals','reviews','official_docs','projects','actions','raw_review_sentences');
