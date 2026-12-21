-- ============================================================================
-- 23_fix_sago_soldout_false_positives.sql
-- 목적: KNU-5pt-v1.4.1 반영 ('사고' 동음이의어 · '품절 없는' 오분류 정정)
--   '사고'는 사고 맥락(접촉·교통·안전사고, 사고가 날, 사고 위험 등)일 때만 부정으로 본다.
--   '사고파는', '곶감사고', '한 번 사고', '기념품 사고', '행사고'(행사이고), '품절 없는 축제'는 부정이 아니다.
--   1) 재판정 결과 중립(0점)이 된 11건 제외 (중립 문장은 적재하지 않는 기존 방침, 17번과 동일)
--   2) 긍정으로 바뀐 1건 재동기화
--   3) festivals.valid_review_count, analysis_runs(RUN_001, 담양) 건수 갱신
-- 근거로 연결된 개선 과제(actions.evidence_review_ids)는 ID 문자열만 보관하므로 그대로 둔다.
-- 재실행해도 결과가 같다.
-- ============================================================================
DELETE FROM reviews WHERE review_id IN (
  'REV_DY_0182', 'REV_DY_0835',
  'REV_SJ_0074', 'REV_SJ_0081', 'REV_SJ_0088', 'REV_SJ_0089', 'REV_SJ_0117',
  'REV_SJ_0192', 'REV_SJ_0213', 'REV_SJ_0214', 'REV_SJ_0218'
);

UPDATE reviews SET sentiment = '긍정', sentiment_score = 1, sentiment_level = '약한 긍정', matched_tokens = '넓고(+1)'
WHERE review_id = 'REV_DY_0258';

UPDATE festivals f SET f.valid_review_count = (SELECT COUNT(*) FROM reviews r WHERE r.festival_id = f.festival_id)
WHERE LEFT(f.festival_id, 9) = 'FST_REAL_';

UPDATE analysis_runs SET analyzed_sentence_count = 767, neutral_excluded_count = 3211,
  note = '긍정 694 / 부정 73, KNU-5pt-v1.4.1 사고 동음이의어·품절 없는 오분류 정정, 중립(0점) 문장은 적재 제외'
WHERE run_id = 'RUN_001';
