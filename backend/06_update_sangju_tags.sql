SET NAMES utf8mb4;
USE festival_review;

-- 06_update_sangju_tags.sql : 상주 후기 중 tag_id가 NULL인 문장을 웹 기준 12개 태그로 키워드 매핑
-- 규칙: 같은 운영항목 태그만 후보 / 점수 = 기준 키워드 x2 + 보조 키워드 x1 / 최고점 선택(동점은 tags 순서) / 0점은 NULL 유지
-- 대상 250건 중 매핑 125건, NULL 유지 125건
-- tag_id IS NULL 조건이 있어 여러 번 실행해도 결과가 같고, 이미 태그가 있는 문장은 바꾸지 않음
-- 되돌리기: 01~05를 다시 실행하면 매핑 전 상태로 돌아감
-- Workbench: 파일을 열고 Execute All(번개 아이콘) -> 아래 결과 탭에 실행 전/후 조회 결과가 차례로 나옴

-- ===================== [실행 전] 확인 =====================
-- (1) 상주 후기 전체 건수·미분류(NULL) 건수·비율
SELECT '실행 전' AS 시점, COUNT(*) AS 전체, SUM(tag_id IS NULL) AS 미분류, ROUND(100 * SUM(tag_id IS NULL) / COUNT(*), 1) AS 미분류_비율
FROM reviews WHERE review_id LIKE 'REV_SJ_%';
-- (2) 태그별 건수 (NULL = 미분류)
SELECT '실행 전' AS 시점, r.category_id, COALESCE(r.tag_id, '(NULL)') AS tag_id, COALESCE(t.tag_name, '미분류') AS tag_name, COUNT(*) AS 건수
FROM reviews r LEFT JOIN tags t ON t.tag_id = r.tag_id
WHERE r.review_id LIKE 'REV_SJ_%'
GROUP BY r.category_id, r.tag_id, t.tag_name ORDER BY r.category_id, r.tag_id IS NULL, r.tag_id;

-- ===================== 태그 매핑 UPDATE =====================
START TRANSACTION;
-- TAG_BOOTH_CROWD: 1건
UPDATE reviews SET tag_id = 'TAG_BOOTH_CROWD' WHERE tag_id IS NULL AND review_id IN ('REV_SJ_0024');
-- TAG_BOOTH_GUIDE: 4건
UPDATE reviews SET tag_id = 'TAG_BOOTH_GUIDE' WHERE tag_id IS NULL AND review_id IN ('REV_SJ_0080', 'REV_SJ_0123', 'REV_SJ_0207', 'REV_SJ_0224');
-- TAG_BOOTH_PROG: 63건
UPDATE reviews SET tag_id = 'TAG_BOOTH_PROG' WHERE tag_id IS NULL AND review_id IN ('REV_SJ_0001', 'REV_SJ_0002', 'REV_SJ_0022', 'REV_SJ_0031', 'REV_SJ_0034', 'REV_SJ_0040', 'REV_SJ_0042', 'REV_SJ_0048', 'REV_SJ_0051', 'REV_SJ_0053', 'REV_SJ_0059', 'REV_SJ_0061', 'REV_SJ_0063', 'REV_SJ_0065', 'REV_SJ_0066', 'REV_SJ_0068', 'REV_SJ_0072', 'REV_SJ_0111', 'REV_SJ_0113', 'REV_SJ_0117', 'REV_SJ_0125', 'REV_SJ_0136', 'REV_SJ_0138', 'REV_SJ_0141', 'REV_SJ_0151', 'REV_SJ_0159', 'REV_SJ_0160', 'REV_SJ_0164', 'REV_SJ_0166', 'REV_SJ_0170', 'REV_SJ_0173', 'REV_SJ_0176', 'REV_SJ_0179', 'REV_SJ_0181', 'REV_SJ_0185', 'REV_SJ_0187', 'REV_SJ_0190', 'REV_SJ_0194', 'REV_SJ_0216', 'REV_SJ_0217', 'REV_SJ_0225', 'REV_SJ_0228', 'REV_SJ_0232', 'REV_SJ_0233', 'REV_SJ_0235', 'REV_SJ_0237', 'REV_SJ_0246', 'REV_SJ_0248', 'REV_SJ_0250', 'REV_SJ_0251', 'REV_SJ_0255', 'REV_SJ_0257', 'REV_SJ_0258', 'REV_SJ_0261', 'REV_SJ_0263', 'REV_SJ_0265', 'REV_SJ_0273', 'REV_SJ_0276', 'REV_SJ_0279', 'REV_SJ_0285', 'REV_SJ_0287', 'REV_SJ_0289', 'REV_SJ_0299');
-- TAG_FOOD_PRICE: 1건
UPDATE reviews SET tag_id = 'TAG_FOOD_PRICE' WHERE tag_id IS NULL AND review_id IN ('REV_SJ_0210');
-- TAG_FOOD_QUALITY: 43건
UPDATE reviews SET tag_id = 'TAG_FOOD_QUALITY' WHERE tag_id IS NULL AND review_id IN ('REV_SJ_0017', 'REV_SJ_0018', 'REV_SJ_0047', 'REV_SJ_0050', 'REV_SJ_0055', 'REV_SJ_0057', 'REV_SJ_0058', 'REV_SJ_0060', 'REV_SJ_0062', 'REV_SJ_0067', 'REV_SJ_0070', 'REV_SJ_0081', 'REV_SJ_0087', 'REV_SJ_0088', 'REV_SJ_0092', 'REV_SJ_0093', 'REV_SJ_0098', 'REV_SJ_0103', 'REV_SJ_0104', 'REV_SJ_0105', 'REV_SJ_0128', 'REV_SJ_0130', 'REV_SJ_0131', 'REV_SJ_0133', 'REV_SJ_0147', 'REV_SJ_0154', 'REV_SJ_0165', 'REV_SJ_0168', 'REV_SJ_0183', 'REV_SJ_0196', 'REV_SJ_0199', 'REV_SJ_0220', 'REV_SJ_0221', 'REV_SJ_0230', 'REV_SJ_0231', 'REV_SJ_0238', 'REV_SJ_0241', 'REV_SJ_0267', 'REV_SJ_0268', 'REV_SJ_0281', 'REV_SJ_0290', 'REV_SJ_0291', 'REV_SJ_0306');
-- TAG_FOOD_SEAT: 6건
UPDATE reviews SET tag_id = 'TAG_FOOD_SEAT' WHERE tag_id IS NULL AND review_id IN ('REV_SJ_0127', 'REV_SJ_0135', 'REV_SJ_0145', 'REV_SJ_0150', 'REV_SJ_0175', 'REV_SJ_0180');
-- TAG_PARK_JAM: 1건
UPDATE reviews SET tag_id = 'TAG_PARK_JAM' WHERE tag_id IS NULL AND review_id IN ('REV_SJ_0121');
-- TAG_PARK_SPACE: 1건
UPDATE reviews SET tag_id = 'TAG_PARK_SPACE' WHERE tag_id IS NULL AND review_id IN ('REV_SJ_0240');
-- TAG_WAIT_ENTRY: 4건
UPDATE reviews SET tag_id = 'TAG_WAIT_ENTRY' WHERE tag_id IS NULL AND review_id IN ('REV_SJ_0084', 'REV_SJ_0109', 'REV_SJ_0114', 'REV_SJ_0174');
-- TAG_WAIT_LONG: 1건
UPDATE reviews SET tag_id = 'TAG_WAIT_LONG' WHERE tag_id IS NULL AND review_id IN ('REV_SJ_0037');
COMMIT;

-- ===================== [실행 후] 확인 =====================
-- 정상 결과: 전체 307 / 미분류 125 / 미분류_비율 40.7
-- (1) 상주 후기 전체 건수·미분류(NULL) 건수·비율
SELECT '실행 후' AS 시점, COUNT(*) AS 전체, SUM(tag_id IS NULL) AS 미분류, ROUND(100 * SUM(tag_id IS NULL) / COUNT(*), 1) AS 미분류_비율
FROM reviews WHERE review_id LIKE 'REV_SJ_%';
-- (2) 태그별 건수 (NULL = 미분류)
SELECT '실행 후' AS 시점, r.category_id, COALESCE(r.tag_id, '(NULL)') AS tag_id, COALESCE(t.tag_name, '미분류') AS tag_name, COUNT(*) AS 건수
FROM reviews r LEFT JOIN tags t ON t.tag_id = r.tag_id
WHERE r.review_id LIKE 'REV_SJ_%'
GROUP BY r.category_id, r.tag_id, t.tag_name ORDER BY r.category_id, r.tag_id IS NULL, r.tag_id;
