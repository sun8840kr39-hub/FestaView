SET NAMES utf8mb4;
-- 20_rollback_enterprise_collaboration.sql : 20번을 되돌릴 때만 실행
-- · 협업 테이블 6개와 그 안의 데이터(팀원·의견·버전·이력)가 모두 삭제됨
-- · actions 검토 메타 컬럼·users.subscription_mode 삭제, 검토 상태와 요금제 값은 옛 값으로 되돌림
-- · 실행 전 Workbench에서 대상 스키마를 더블클릭(USE)할 것
-- · 주의: 20번 이후 app.py는 새 검토 상태 값을 쓰므로, 되돌릴 때는 app.py도 이전 버전으로 함께 되돌릴 것

DROP TABLE IF EXISTS project_history, action_versions, action_review_comments,
                     project_members, organization_members, organizations;

-- 검토 상태 값 되돌리기 (보완 요청은 옛 값이 없어 검토중으로)
UPDATE actions SET review_status = CASE review_status
    WHEN '작성 중'   THEN '검토전'
    WHEN '검토 요청' THEN '검토중'
    WHEN '보완 요청' THEN '검토중'
    WHEN '승인'      THEN '확정'
    ELSE review_status END;
ALTER TABLE actions
    MODIFY COLUMN review_status VARCHAR(20) NOT NULL DEFAULT '검토전' COMMENT '검토 상태 (검토전|검토중|확정)';

SET @has_col := (SELECT COUNT(*) FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'actions' AND COLUMN_NAME = 'requested_by');
SET @ddl := IF(@has_col = 1,
  'ALTER TABLE actions DROP COLUMN approved_at, DROP COLUMN approved_by, DROP COLUMN requested_at, DROP COLUMN requested_by',
  'SELECT ''actions 검토 메타 컬럼이 이미 없습니다'' AS 안내');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 요금제: PRO+SINGLE 중 원래 PROJECT였던 계정은 20번 실행 전 기록해 둔 ID로 직접 되돌릴 것
-- UPDATE users SET plan_type = 'PROJECT' WHERE user_id IN ( /* 기록해 둔 ID */ );
SET @has_col := (SELECT COUNT(*) FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'subscription_mode');
SET @ddl := IF(@has_col = 1,
  'ALTER TABLE users DROP COLUMN subscription_mode',
  'SELECT ''subscription_mode 컬럼이 이미 없습니다'' AS 안내');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
ALTER TABLE users
    MODIFY COLUMN plan_type VARCHAR(20) NOT NULL DEFAULT 'FREE' COMMENT '요금제 FREE/PROJECT/PRO/ENTERPRISE';

SELECT COUNT(*) AS 남은_협업테이블 FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN ('organizations', 'organization_members', 'project_members',
                     'action_review_comments', 'action_versions', 'project_history');
