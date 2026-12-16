-- 20_add_enterprise_collaboration.sql
-- Enterprise 작업실 협업 기능(조직·팀원 · 프로젝트 권한 · 초안 검토 · 변경 이력/버전 복원) 추가 DDL
-- 기존 10개 테이블 구조를 깨지 않는 순수 추가형(Additive) 마이그레이션
-- ※ 공용 DB 실행 전 박시윤님(DB 담당) 검토 및 테이블명세서 동기화 후 적용

-- 1) 조직(팀) 테이블
CREATE TABLE IF NOT EXISTS organizations (
    org_id      VARCHAR(20)  NOT NULL COMMENT '조직 고유 ID (ORG_0001)',
    name        VARCHAR(120) NOT NULL COMMENT '조직명 (예: 상주시 축제기획팀)',
    owner_id    VARCHAR(20)  NOT NULL COMMENT '조직 생성자(최초 관리자) 사용자 ID',
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '조직 생성 일시',
    PRIMARY KEY (org_id),
    CONSTRAINT fk_organizations_owner FOREIGN KEY (owner_id) REFERENCES users (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Enterprise 협업 조직';

-- 2) 조직 팀원 및 초대 테이블
CREATE TABLE IF NOT EXISTS organization_members (
    member_id    VARCHAR(20)  NOT NULL COMMENT '조직 멤버십/초대 고유 ID (OM_0001)',
    org_id       VARCHAR(20)  NOT NULL COMMENT '소속 조직 ID',
    user_id      VARCHAR(20)  NULL     COMMENT '가입 사용자 ID (초대 수락 전 미가입 시 NULL 가능)',
    invite_email VARCHAR(120) NOT NULL COMMENT '초대 대상 이메일',
    role         VARCHAR(16)  NOT NULL DEFAULT 'viewer' COMMENT '조직 역할 (admin:관리자, editor:편집자, viewer:열람자)',
    status       VARCHAR(16)  NOT NULL DEFAULT 'invited' COMMENT '멤버 상태 (invited:초대중, active:참여중)',
    invited_by   VARCHAR(20)  NOT NULL COMMENT '초대 발송자 사용자 ID',
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '초대/등록 일시',
    accepted_at  DATETIME     NULL     COMMENT '초대 수락 일시',
    PRIMARY KEY (member_id),
    UNIQUE KEY uk_org_invite_email (org_id, invite_email),
    KEY idx_org_members_user (user_id),
    CONSTRAINT fk_org_members_org FOREIGN KEY (org_id) REFERENCES organizations (org_id) ON DELETE CASCADE,
    CONSTRAINT fk_org_members_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE SET NULL,
    CONSTRAINT fk_org_members_inviter FOREIGN KEY (invited_by) REFERENCES users (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='조직 팀원 및 초대 현황';

-- 3) 프로젝트별 참여자 및 역할 테이블
CREATE TABLE IF NOT EXISTS project_members (
    pm_id       VARCHAR(20) NOT NULL COMMENT '프로젝트 멤버십 고유 ID (PM_0001)',
    project_id  VARCHAR(20) NOT NULL COMMENT '프로젝트 ID',
    user_id     VARCHAR(20) NOT NULL COMMENT '참여 사용자 ID',
    role        VARCHAR(16) NOT NULL DEFAULT 'viewer' COMMENT '프로젝트 역할 (admin:관리자, editor:편집자, viewer:열람자)',
    added_by    VARCHAR(20) NOT NULL COMMENT '권한 부여자 사용자 ID',
    created_at  DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '권한 부여 일시',
    updated_at  DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '역할 변경 일시',
    PRIMARY KEY (pm_id),
    UNIQUE KEY uk_project_member (project_id, user_id),
    KEY idx_project_members_user (user_id),
    CONSTRAINT fk_project_members_project FOREIGN KEY (project_id) REFERENCES projects (project_id) ON DELETE CASCADE,
    CONSTRAINT fk_project_members_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
    CONSTRAINT fk_project_members_adder FOREIGN KEY (added_by) REFERENCES users (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='프로젝트 참여자 및 역할 권한';

-- 4) 초안 검토 의견(코멘트) 테이블
CREATE TABLE IF NOT EXISTS action_review_comments (
    comment_id  VARCHAR(20) NOT NULL COMMENT '검토 의견 고유 ID (CMT_0001)',
    action_id   VARCHAR(20) NOT NULL COMMENT '대상 개선과제/초안 ID',
    project_id  VARCHAR(20) NOT NULL COMMENT '소속 프로젝트 ID',
    author_id   VARCHAR(20) NOT NULL COMMENT '의견 작성자 사용자 ID',
    content     TEXT        NOT NULL COMMENT '검토 의견 내용',
    created_at  DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '의견 등록 일시',
    PRIMARY KEY (comment_id),
    KEY idx_comments_action (action_id, created_at),
    CONSTRAINT fk_comments_action FOREIGN KEY (action_id) REFERENCES actions (action_id) ON DELETE CASCADE,
    CONSTRAINT fk_comments_project FOREIGN KEY (project_id) REFERENCES projects (project_id) ON DELETE CASCADE,
    CONSTRAINT fk_comments_author FOREIGN KEY (author_id) REFERENCES users (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='초안 검토 의견 목록';

-- 5) 초안 이전 버전 백업 및 복원 테이블
CREATE TABLE IF NOT EXISTS action_versions (
    version_id   VARCHAR(20)  NOT NULL COMMENT '초안 버전 고유 ID (VER_0001)',
    action_id    VARCHAR(20)  NOT NULL COMMENT '대상 개선과제/초안 ID',
    project_id   VARCHAR(20)  NOT NULL COMMENT '소속 프로젝트 ID',
    version_no   INT          NOT NULL COMMENT '과제 내 순차 버전 번호 (1, 2, 3...)',
    action_title VARCHAR(200) NULL     COMMENT '스냅샷 시점 과제 제목',
    ai_draft     TEXT         NULL     COMMENT '스냅샷 시점 AI 초안 원문',
    edited_draft TEXT         NULL     COMMENT '스냅샷 시점 사용자 편집본',
    created_by   VARCHAR(20)  NOT NULL COMMENT '버전 저장(또는 재생성 전 백업) 수행자 ID',
    reason       VARCHAR(100) NOT NULL DEFAULT 'regenerate_backup' COMMENT '백업 사유 (regenerate_backup|restore_backup|manual_snapshot)',
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '버전 보관 일시',
    PRIMARY KEY (version_id),
    KEY idx_versions_action (action_id, version_no),
    CONSTRAINT fk_versions_action FOREIGN KEY (action_id) REFERENCES actions (action_id) ON DELETE CASCADE,
    CONSTRAINT fk_versions_project FOREIGN KEY (project_id) REFERENCES projects (project_id) ON DELETE CASCADE,
    CONSTRAINT fk_versions_actor FOREIGN KEY (created_by) REFERENCES users (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='초안 재생성·복원 전 버전 보관';

-- 6) 프로젝트 변경 이력(감사 로그) 테이블
CREATE TABLE IF NOT EXISTS project_history (
    history_id   VARCHAR(20)  NOT NULL COMMENT '변경 이력 고유 ID (HIS_0001)',
    project_id   VARCHAR(20)  NOT NULL COMMENT '소속 프로젝트 ID',
    actor_id     VARCHAR(20)  NOT NULL COMMENT '작업 수행자 사용자 ID',
    target_type  VARCHAR(24)  NOT NULL COMMENT '변경 대상 유형 (doc|action|draft|review|member)',
    target_id    VARCHAR(32)  NULL     COMMENT '변경 대상 고유 ID',
    action_type  VARCHAR(32)  NOT NULL COMMENT '행위 유형 (create|update|delete|status_change|comment|restore|role_change)',
    summary      VARCHAR(255) NOT NULL COMMENT '사람이 읽기 쉬운 변경 요약',
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '변경 발생 일시',
    PRIMARY KEY (history_id),
    KEY idx_history_project (project_id, created_at),
    CONSTRAINT fk_history_project FOREIGN KEY (project_id) REFERENCES projects (project_id) ON DELETE CASCADE,
    CONSTRAINT fk_history_actor FOREIGN KEY (actor_id) REFERENCES users (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='프로젝트 자료·과제·초안 변경 이력';

-- 7) actions 테이블 초안 검토 메타 컬럼 확장 (요청자·승인자·시각)
ALTER TABLE actions
    MODIFY COLUMN review_status VARCHAR(20) NOT NULL DEFAULT '작성 중'
        COMMENT '초안 검토 상태 (작성 중|검토 요청|보완 요청|승인 / 기존 검토전|검토중|확정 호환)',
    ADD COLUMN requested_by VARCHAR(20) NULL COMMENT '초안 검토 요청자 사용자 ID',
    ADD COLUMN requested_at DATETIME    NULL COMMENT '초안 검토 요청 일시',
    ADD COLUMN approved_by  VARCHAR(20) NULL COMMENT '초안 최종 승인자 사용자 ID',
    ADD COLUMN approved_at  DATETIME    NULL COMMENT '초안 최종 승인 일시';

-- 8) Pro 이용 방식 구분 컬럼 추가 (행사 단건 SINGLE | 정기 이용 RECURRING, 비-Pro는 NULL)
ALTER TABLE users
    ADD COLUMN subscription_mode VARCHAR(16) NULL
        COMMENT 'Pro 이용 방식 (SINGLE:행사 단건 이용, RECURRING:정기 이용, 비-Pro는 NULL)';

-- 시연 계정 Pro 단건/정기 구분 설정 (박시윤님 검토 후 적용)
-- USER_0001: Pro · 행사 단건 이용(SINGLE) / USER_0002: Pro · 정기 이용(RECURRING)
UPDATE users SET plan_type = 'PRO', subscription_mode = 'SINGLE'    WHERE user_id = 'USER_0001';
UPDATE users SET plan_type = 'PRO', subscription_mode = 'RECURRING' WHERE user_id = 'USER_0002';
