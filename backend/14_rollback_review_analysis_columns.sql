-- 14_rollback_review_analysis_columns.sql : 14번을 되돌릴 때만 실행 (분석 컬럼·이력 삭제, 후기 본문은 그대로)
ALTER TABLE reviews DROP FOREIGN KEY fk_reviews_run;
ALTER TABLE reviews DROP INDEX idx_reviews_run,
  DROP COLUMN run_id, DROP COLUMN matched_tokens, DROP COLUMN sentiment_level, DROP COLUMN sentiment_score;
DROP TABLE IF EXISTS analysis_runs;
