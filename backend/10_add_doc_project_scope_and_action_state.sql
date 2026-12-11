-- ============================================================================
-- 10_add_doc_project_scope_and_action_state.sql
-- 목적:
--   1) official_docs.project_id 추가 -> 타 프로젝트 전용 업로드 문서가 대조·초안에 섞이지 않도록 격리
--      (NULL = 나라장터 등 축제 공용 공식문서, 값 있음 = 해당 프로젝트 전용 업로드/직접입력 문서)
--   2) actions 작업 저장·복원 컬럼 추가 -> 초안 포함 선택, 검토 상태, 편집본, 수정 시각 저장
--      (다른 브라우저/재접속 시 마지막 작업 상태 그대로 복원)
-- 안전성: 기존 테이블·데이터를 삭제하지 않는 ALTER TABLE 마이그레이션 (MySQL 8.0)
-- ============================================================================

-- 1) official_docs: 프로젝트 범위 컬럼 및 FK/인덱스 추가
ALTER TABLE official_docs
    ADD COLUMN project_id VARCHAR(20) NULL COMMENT '프로젝트 전용 문서 FK (NULL이면 축제 공용 문서)' AFTER festival_id,
    ADD INDEX idx_official_docs_project (project_id),
    ADD CONSTRAINT fk_official_docs_project
        FOREIGN KEY (project_id) REFERENCES projects(project_id)
        ON DELETE CASCADE;

-- 2) actions: 초안 포함 선택 · 검토 상태 · 편집본 · 최종 수정 시각 컬럼 추가
ALTER TABLE actions
    ADD COLUMN include_in_draft TINYINT(1) NOT NULL DEFAULT 1 COMMENT '초안 포함 선택 여부 (1=포함, 0=제외)' AFTER stage,
    ADD COLUMN review_status VARCHAR(20) NOT NULL DEFAULT '검토전' COMMENT '검토 상태 (검토전|검토중|확정)' AFTER include_in_draft,
    ADD COLUMN edited_draft TEXT NULL COMMENT '사용자 직접 편집 초안 (NULL이면 ai_draft 표시)' AFTER review_status,
    ADD COLUMN updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '최종 수정 시각' AFTER edited_draft;
