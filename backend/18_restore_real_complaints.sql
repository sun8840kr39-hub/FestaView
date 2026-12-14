-- ============================================================================
-- 18_restore_real_complaints.sql
-- 목적: KNU-5pt-v1.3.1 반영
--   17번에서 단독 '없었' 제거로 중립 판정돼 함께 삭제된 실제 불만 문장 복원
--   - REV_SJ_0197 상주곶감축제 · 먹거리 : '정신이 없'(-1)
--   - REV_SJ_0295 상주이야기축제 · 주차 : '할수가 없었'(-1)
--   REV_SJ_0296(같은 주차 문장이 부스 항목에 중복 저장된 행)은 항목이 맞지 않아 복원하지 않음.
--   원본 값: 04_insert_sangju_reviews.sql, 태그: 13_cleanup_review_tags_and_dates.sql
-- 재실행해도 안전(INSERT IGNORE).
-- ============================================================================
INSERT IGNORE INTO reviews
  (review_id, festival_id, year, source, category_id, tag_id, sentiment, sentiment_score, sentiment_level, matched_tokens, content, created_at, is_demo_public)
VALUES
  ('REV_SJ_0197', 'FST_REAL_01', 2026, '네이버 블로그', 'CAT_FOOD', 'TAG_FOOD_QUALITY', '부정', -1, '약한 부정', '정신이 없(-1)', '곶감 파느라 정신이 없어서..', '2026-11-19', 0),
  ('REV_SJ_0295', 'FST_REAL_02', 2026, '네이버 블로그', 'CAT_PARKING', 'TAG_PARK_SPACE', '부정', -1, '약한 부정', '할수가 없었(-1)', '행사장에 있는 주차장은 개인이 주차를 할수가 없었어요.', '2026-01-23', 0);

UPDATE festivals f SET f.valid_review_count = (SELECT COUNT(*) FROM reviews r WHERE r.festival_id = f.festival_id)
WHERE f.festival_id IN ('FST_REAL_01', 'FST_REAL_02');
