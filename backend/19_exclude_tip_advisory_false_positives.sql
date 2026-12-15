-- 19_exclude_tip_advisory_false_positives.sql
-- KNU-5pt-v1.4: 순수 팁·사전 안내 문장 중립 예외 처리 및 이중부정(불편함 없/정체 없) 긍정 보정
-- 대상: 실제 축제 4곳 부정 후기 중 순수 팁·사전안내 42건 중립 제외 + 이중부정 3건 긍정 보정
-- 실제 방문 경험 불만(과거형·직접 경험)이 동반된 문장은 부정 유지

START TRANSACTION;

-- 1) 순수 팁·사전 안내 오분류 42건 중립 제외
DELETE FROM reviews WHERE review_id IN ('REV_SJ_0077', 'REV_SJ_0078', 'REV_SJ_0079', 'REV_SJ_0080', 'REV_SJ_0212', 'REV_SJ_0225', 'REV_DY_0039', 'REV_DY_0060', 'REV_DY_0087', 'REV_DY_0123', 'REV_DY_0133', 'REV_DY_0227', 'REV_DY_0253', 'REV_DY_0274', 'REV_DY_0290', 'REV_DY_0296', 'REV_DY_0334', 'REV_DY_0392', 'REV_DY_0393', 'REV_DY_0430', 'REV_DY_0431', 'REV_DY_0467', 'REV_DY_0483', 'REV_DY_0500', 'REV_DY_0528', 'REV_DY_0541', 'REV_DY_0640', 'REV_DY_0665', 'REV_DY_0667', 'REV_DY_0683', 'REV_DY_0684', 'REV_DY_0686', 'REV_DY_0692', 'REV_DY_0694', 'REV_DY_0741', 'REV_DY_0742', 'REV_DY_0751', 'REV_DY_0764', 'REV_DY_0822', 'REV_DY_0885', 'REV_DY_0886', 'REV_DY_0909');

-- 2) 이중부정(불편함 없·정체 없) 3건 긍정 보정
UPDATE reviews SET sentiment = '긍정', sentiment_score = 2, sentiment_level = '강한 긍정', matched_tokens = '불편함 없(+2:이중부정)' WHERE review_id = 'REV_SJ_0244';
UPDATE reviews SET sentiment = '긍정', sentiment_score = 2, sentiment_level = '강한 긍정', matched_tokens = '정체 없(+2:이중부정)' WHERE review_id = 'REV_DY_0460';
UPDATE reviews SET sentiment = '긍정', sentiment_score = 2, sentiment_level = '강한 긍정', matched_tokens = '불편함 없(+2:이중부정)' WHERE review_id = 'REV_DY_0782';

-- 3) 담양대나무축제 분석 실행 이력(analysis_runs RUN_001) 수치·버전 동기화
UPDATE analysis_runs SET lexicon_rules = 132, analyzed_sentence_count = 769, neutral_excluded_count = 3209, note = '긍정 693 / 부정 76, KNU-5pt-v1.4 팁·사전안내 중립예외 및 이중부정 보정 반영, 중립(0점) 문장은 적재 제외' WHERE run_id = 'RUN_001';

COMMIT;
