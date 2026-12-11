-- ============================================================================
-- 11_update_demo_review_channels.sql
-- 목적: 가상 데모 4개 축제(FST_DEMO_01~04, 360건)의 채널(source)을
--       시연·필터 테스트용으로 4개 채널에 결정적(deterministic) 비율로 분산
--       (네이버 블로그 55% · 네이버 카페 20% · 네이버 지도 15% · 카카오맵 10%)
-- 주의: 실제 상주 데이터(FST_REAL_01~03)는 단 1건도 수정하지 않음!
-- ============================================================================

UPDATE reviews
SET source = CASE (CRC32(review_id) % 20)
    WHEN 11 THEN '네이버 카페'
    WHEN 12 THEN '네이버 카페'
    WHEN 13 THEN '네이버 카페'
    WHEN 14 THEN '네이버 카페'
    WHEN 15 THEN '네이버 지도'
    WHEN 16 THEN '네이버 지도'
    WHEN 17 THEN '네이버 지도'
    WHEN 18 THEN '카카오맵'
    WHEN 19 THEN '카카오맵'
    ELSE '네이버 블로그'
END
WHERE LEFT(festival_id, 9) = 'FST_DEMO_';
