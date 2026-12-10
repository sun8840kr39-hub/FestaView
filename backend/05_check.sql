SET NAMES utf8mb4;
USE festival_review;
-- 05_check.sql : 적재 확인용 조회
SELECT 'categories' t, COUNT(*) n FROM categories UNION ALL
SELECT 'tags', COUNT(*) FROM tags UNION ALL
SELECT 'festivals', COUNT(*) FROM festivals UNION ALL
SELECT 'users', COUNT(*) FROM users UNION ALL
SELECT 'official_docs', COUNT(*) FROM official_docs UNION ALL
SELECT 'reviews', COUNT(*) FROM reviews UNION ALL
SELECT 'projects', COUNT(*) FROM projects UNION ALL
SELECT 'actions', COUNT(*) FROM actions UNION ALL
SELECT 'raw_review_sentences', COUNT(*) FROM raw_review_sentences;

-- 상주 축제별 운영항목·감성 분포
SELECT f.name, c.category_name, r.sentiment, COUNT(*) AS cnt
FROM reviews r JOIN festivals f ON f.festival_id = r.festival_id
JOIN categories c ON c.category_id = r.category_id
WHERE r.festival_id LIKE 'FST_REAL_%'
GROUP BY f.name, c.category_name, r.sentiment
ORDER BY f.name, c.category_name, r.sentiment;
