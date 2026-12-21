-- ============================================================================
-- 24_fix_general_context_false_positives.sql
-- 목적: KNU-5pt-v1.4.2 반영 (축제와 무관하게 생기는 일반 문맥 오분류 정정)
--   부정 아님: '바가지 없는', '쓰레기 하나 없이', '쓰레기는 지정된 곳에', '떠나기 아쉬울 정도로',
--             '하루로는 부족한', '보기엔 아까운', '덜 힘들게', '복잡한 일상·도심', '다리 불편한',
--             '빼놓기 어렵다', '기가막히게'
--   긍정 아님: '완벽 가이드·공략·정리'(블로그 제목), '행복 놀이공간'(시설 이름), '최고 20°'(기온)
--   1) 재판정 결과 중립(0점)이 된 40건 제외 (중립 문장은 적재하지 않는 기존 방침, 17·23번과 동일)
--   2) 점수·근거 토큰이 바뀐 7건 재동기화
--   3) festivals.valid_review_count, analysis_runs(RUN_001, 담양) 건수 갱신
-- 재실행해도 결과가 같다.
-- ============================================================================
DELETE FROM reviews WHERE review_id IN (
  'REV_DY_0025', 'REV_DY_0043', 'REV_DY_0106', 'REV_DY_0113', 'REV_DY_0115', 'REV_DY_0119',
  'REV_DY_0196', 'REV_DY_0202', 'REV_DY_0240', 'REV_DY_0263', 'REV_DY_0428', 'REV_DY_0450',
  'REV_DY_0475', 'REV_DY_0498', 'REV_DY_0501', 'REV_DY_0503', 'REV_DY_0506', 'REV_DY_0514',
  'REV_DY_0516', 'REV_DY_0521', 'REV_DY_0546', 'REV_DY_0549', 'REV_DY_0550', 'REV_DY_0595',
  'REV_DY_0647', 'REV_DY_0671', 'REV_DY_0679', 'REV_DY_0703', 'REV_DY_0704', 'REV_DY_0705',
  'REV_DY_0720', 'REV_DY_0754', 'REV_DY_0776', 'REV_DY_0823', 'REV_DY_0845', 'REV_DY_0846',
  'REV_DY_0847', 'REV_SJ_0060', 'REV_SJ_0061', 'REV_SJ_0233'
);

UPDATE reviews SET sentiment = '부정', sentiment_score = -1, sentiment_level = '약한 부정', matched_tokens = '힘들(-1)' WHERE review_id = 'REV_DY_0156';
UPDATE reviews SET sentiment = '부정', sentiment_score = -1, sentiment_level = '약한 부정', matched_tokens = '아쉬(-1)' WHERE review_id = 'REV_DY_0319';
UPDATE reviews SET sentiment = '긍정', sentiment_score = 1, sentiment_level = '약한 긍정', matched_tokens = '좋아(+1)' WHERE review_id = 'REV_DY_0419';
UPDATE reviews SET sentiment = '부정', sentiment_score = -1, sentiment_level = '약한 부정', matched_tokens = '복잡(-1)' WHERE review_id = 'REV_DY_0512';
UPDATE reviews SET sentiment = '긍정', sentiment_score = 1, sentiment_level = '약한 긍정', matched_tokens = '추천(+1)' WHERE review_id = 'REV_DY_0670';
UPDATE reviews SET sentiment = '긍정', sentiment_score = 1, sentiment_level = '약한 긍정', matched_tokens = '추천(+1)' WHERE review_id = 'REV_DY_0672';
UPDATE reviews SET sentiment = '긍정', sentiment_score = 1, sentiment_level = '약한 긍정', matched_tokens = '추천(+1)' WHERE review_id = 'REV_DY_0913';

UPDATE festivals f SET f.valid_review_count = (SELECT COUNT(*) FROM reviews r WHERE r.festival_id = f.festival_id)
WHERE LEFT(f.festival_id, 9) = 'FST_REAL_';

UPDATE analysis_runs SET analyzed_sentence_count = 730, neutral_excluded_count = 3248,
  note = '긍정 675 / 부정 55, KNU-5pt-v1.4.2 일반 문맥 오분류 정정(없음·칭찬 관용구·블로그 제목 등), 중립(0점) 문장은 적재 제외'
WHERE run_id = 'RUN_001';
