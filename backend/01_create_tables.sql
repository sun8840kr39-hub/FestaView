-- =====================================================================
-- 얼렁뚝딱 웹서비스 DB (MySQL 8.0용) - 01_create_tables.sql
-- 기준: 팀 schema.sql(SQLite/PostgreSQL 호환)의 테이블명·컬럼명·ID 규칙
-- 변경: TEXT PK -> VARCHAR, 불리언 -> TINYINT(1), 날짜 -> DATE/DATETIME, utf8mb4
-- schema.sql과 다른 점(의도적):
--   1) reviews.tag_id NULL 허용  (상주 실제 데이터 314건 중 세부태그 미분류 문장이 있어서. 분석서 요구사항⑩과 같음)
--   2) raw_review_sentences 테이블 추가 (상주 원본 CSV 보관용 스테이징. 웹 코드와 무관)
--   3) users.password_hash 컬럼 추가 (12/9, 이메일 회원가입·로그인용. 기존 DB는 08_alter_users_password.sql 실행)
-- 주의: 다시 실행하면 기존 테이블과 데이터가 모두 삭제됨
-- =====================================================================
CREATE DATABASE IF NOT EXISTS festival_review
  DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE festival_review;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS raw_review_sentences, actions, projects, official_docs, reviews, festivals, tags, categories, users;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE users (
  user_id        VARCHAR(20)  NOT NULL COMMENT '회원ID (USER_0001)',
  email          VARCHAR(100) NOT NULL COMMENT '이메일',
  password_hash  VARCHAR(255) NULL     COMMENT '비밀번호 해시(werkzeug). 소셜·데모 계정은 NULL',
  name           VARCHAR(50)  NOT NULL COMMENT '이름',
  org_name       VARCHAR(100) NULL     COMMENT '소속 기관명',
  org_type       VARCHAR(30)  NULL     COMMENT '기관 유형',
  plan_type      VARCHAR(20)  NOT NULL DEFAULT 'FREE'  COMMENT '요금제 FREE/PRO/ENTERPRISE',
  auth_provider  VARCHAR(20)  NOT NULL DEFAULT 'EMAIL' COMMENT '가입유형 EMAIL/NAVER/KAKAO/GOOGLE',
  created_at     DATETIME     NULL     DEFAULT CURRENT_TIMESTAMP COMMENT '가입일시',
  PRIMARY KEY (user_id),
  UNIQUE KEY uk_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='회원';

CREATE TABLE categories (
  category_id    VARCHAR(20) NOT NULL COMMENT '운영항목ID (CAT_PARKING)',
  category_name  VARCHAR(30) NOT NULL COMMENT '항목명',
  color_hex      VARCHAR(7)  NULL     COMMENT '화면 표시 색상',
  sort_order     INT         NULL     COMMENT '정렬 순서',
  PRIMARY KEY (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='운영항목(기준 데이터 4개)';

CREATE TABLE tags (
  tag_id         VARCHAR(30)  NOT NULL COMMENT '세부태그ID (TAG_PARK_JAM)',
  category_id    VARCHAR(20)  NOT NULL COMMENT '상위 운영항목',
  tag_name       VARCHAR(50)  NOT NULL COMMENT '태그명',
  keywords       VARCHAR(500) NULL     COMMENT '분류 키워드(쉼표 구분)',
  PRIMARY KEY (tag_id),
  CONSTRAINT fk_tags_category FOREIGN KEY (category_id) REFERENCES categories (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='세부태그(기준 데이터 12개)';

CREATE TABLE festivals (
  festival_id        VARCHAR(20)  NOT NULL COMMENT '축제ID (가상 FST_DEMO_nn / 실제 FST_REAL_nn)',
  name               VARCHAR(100) NOT NULL COMMENT '축제명',
  category           VARCHAR(50)  NULL     COMMENT '축제 분류',
  region             VARCHAR(50)  NULL     COMMENT '개최지역',
  organizer          VARCHAR(100) NULL     COMMENT '주최/주관',
  years_covered      VARCHAR(20)  NULL     COMMENT '분석 대상 연도 범위',
  analysis_period    VARCHAR(50)  NULL     COMMENT '분석 기간',
  valid_review_count INT          NULL     COMMENT '유효 후기(문장) 수',
  official_doc_count INT          NULL     COMMENT '공식문서 수',
  is_primary_demo    TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '대표 시연 축제 여부',
  PRIMARY KEY (festival_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='축제';

CREATE TABLE reviews (
  review_id      VARCHAR(20)  NOT NULL COMMENT '후기ID (가상 REV_0001 / 상주 REV_SJ_0001)',
  festival_id    VARCHAR(20)  NOT NULL COMMENT '축제ID',
  year           INT          NULL     COMMENT '작성 연도',
  source         VARCHAR(30)  NULL     COMMENT '수집 채널(네이버 블로그 등)',
  category_id    VARCHAR(20)  NOT NULL COMMENT '운영항목ID',
  tag_id         VARCHAR(30)  NULL     COMMENT '세부태그ID (미분류 NULL, schema.sql은 NOT NULL)',
  sentiment      VARCHAR(10)  NOT NULL COMMENT '긍정/부정',
  content        TEXT         NOT NULL COMMENT '후기 문장',
  created_at     DATE         NULL     COMMENT '작성일',
  is_demo_public TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '데모 공개 여부',
  PRIMARY KEY (review_id),
  KEY idx_reviews_festival (festival_id, category_id),
  CONSTRAINT fk_reviews_festival FOREIGN KEY (festival_id) REFERENCES festivals (festival_id),
  CONSTRAINT fk_reviews_category FOREIGN KEY (category_id) REFERENCES categories (category_id),
  CONSTRAINT fk_reviews_tag      FOREIGN KEY (tag_id)      REFERENCES tags (tag_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='방문후기(문장 단위)';

CREATE TABLE official_docs (
  doc_id         VARCHAR(20)  NOT NULL COMMENT '문서ID (DOC_001)',
  festival_id    VARCHAR(20)  NOT NULL COMMENT '축제ID',
  year           INT          NULL     COMMENT '문서 연도',
  title          VARCHAR(255) NOT NULL COMMENT '문서 제목(파일명)',
  category_id    VARCHAR(20)  NULL     COMMENT '조항이 다루는 운영항목',
  clause_summary TEXT         NULL     COMMENT '핵심 조항 요약',
  page_ref       VARCHAR(20)  NULL     COMMENT '쪽 번호',
  PRIMARY KEY (doc_id),
  CONSTRAINT fk_docs_festival FOREIGN KEY (festival_id) REFERENCES festivals (festival_id),
  CONSTRAINT fk_docs_category FOREIGN KEY (category_id) REFERENCES categories (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='공식문서';

CREATE TABLE projects (
  project_id     VARCHAR(20)  NOT NULL COMMENT '프로젝트ID (PRJ_001)',
  user_id        VARCHAR(20)  NOT NULL COMMENT '회원ID',
  festival_id    VARCHAR(20)  NOT NULL COMMENT '대상 축제',
  title          VARCHAR(200) NOT NULL COMMENT '프로젝트명',
  stage          VARCHAR(10)  NOT NULL DEFAULT '등록' COMMENT '등록/대조/초안',
  doc_count      INT          NOT NULL DEFAULT 0 COMMENT '등록 문서 수',
  updated_at     DATETIME     NULL     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '수정일시',
  PRIMARY KEY (project_id),
  CONSTRAINT fk_projects_user     FOREIGN KEY (user_id)     REFERENCES users (user_id),
  CONSTRAINT fk_projects_festival FOREIGN KEY (festival_id) REFERENCES festivals (festival_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='프로젝트';

CREATE TABLE actions (
  action_id           VARCHAR(20)  NOT NULL COMMENT '개선과제ID (ACT_001)',
  project_id          VARCHAR(20)  NOT NULL COMMENT '프로젝트ID',
  doc_id              VARCHAR(20)  NULL     COMMENT '근거 공식문서',
  category_id         VARCHAR(20)  NULL     COMMENT '대상 운영항목',
  official_clause     TEXT         NULL     COMMENT '공식문서 조항',
  review_finding      TEXT         NULL     COMMENT '후기에서 확인된 문제',
  action_title        VARCHAR(200) NOT NULL COMMENT '개선과제명',
  ai_draft            TEXT         NULL     COMMENT 'AI 보완초안',
  extra_check_needed  TEXT         NULL     COMMENT '추가확인자료',
  evidence_review_ids VARCHAR(500) NULL     COMMENT '근거 후기ID 목록(쉼표 구분)',
  stage               VARCHAR(10)  NOT NULL DEFAULT '초안' COMMENT '진행단계',
  PRIMARY KEY (action_id),
  CONSTRAINT fk_actions_project  FOREIGN KEY (project_id)  REFERENCES projects (project_id),
  CONSTRAINT fk_actions_doc      FOREIGN KEY (doc_id)      REFERENCES official_docs (doc_id),
  CONSTRAINT fk_actions_category FOREIGN KEY (category_id) REFERENCES categories (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='개선과제';

-- 상주 원본 CSV 그대로 보관(추가 테이블). review_id로 reviews와 연결, 적재 제외 행은 review_id NULL
CREATE TABLE raw_review_sentences (
  raw_id             INT           NOT NULL AUTO_INCREMENT COMMENT '원본 행 번호',
  review_id          VARCHAR(20)   NULL     COMMENT '적재된 reviews.review_id (제외 시 NULL)',
  festival_name      VARCHAR(100)  NOT NULL,
  channel            VARCHAR(20)   NULL,
  post_date          DATE          NULL,
  category_id        VARCHAR(20)   NULL,
  is_safety_category TINYINT(1)    NULL,
  sentiment          VARCHAR(10)   NULL     COMMENT 'positive/negative 원본값',
  raw_tags           VARCHAR(100)  NULL     COMMENT '원본 태그(복수는 쉼표)',
  sentence           TEXT          NOT NULL,
  url                VARCHAR(500)  NULL,
  load_note          VARCHAR(100)  NULL     COMMENT '적재/제외 사유',
  PRIMARY KEY (raw_id),
  KEY idx_raw_review (review_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='상주 원본 문장(스테이징)';
