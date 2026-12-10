-- =====================================================================
-- 09_insert_sangju_official_docs_and_gap.sql
-- 대상 DB: festival_review (시윤님 backend_mysql_v1.1 01~08 SQL 실행 후 추가)
-- 내용: 나라장터 상주 실제 공식문서 3건 + 상주 B2B 프로젝트 1건 + Gap 개선과제 4건
-- =====================================================================
USE festival_review;
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DELETE FROM actions WHERE action_id LIKE 'ACT_SJ_%';
DELETE FROM projects WHERE project_id = 'PRJ_REAL_01';
DELETE FROM official_docs WHERE doc_id LIKE 'DOC_SJ_%';

-- 1. 나라장터 상주 실제 공식문서 3건
INSERT INTO official_docs (doc_id, festival_id, year, title, category_id, clause_summary, page_ref) VALUES
('DOC_SJ_01', 'FST_REAL_01', 2027, '2027 상주곶감축제 대형텐트(TFS) 임차설치 및 관리용역 과업지시서 (R26BK01871535)', 'CAT_WAIT',
 'TFS 대형텐트(30×110m, 3,300㎡), 출입게이트 6개소(2.0×2.0m), 슬로프 6개소 설치 및 관람객·시설물 안전관리·인력운영 기준', '3장 시설현황'),
('DOC_SJ_02', 'FST_REAL_01', 2027, '2027 상주곶감축제 대형텐트(TFS) 임차설치 및 관리용역 공고문 (R26BK01871535)', 'CAT_PARKING',
 '태평성대경상감영공원 일원(삼백로 323) 개최, 사업예산 117,000,000원, 2027.1.22~1.24 운영 및 결과보고', '공고문 1~2쪽'),
('DOC_SJ_03', 'FST_REAL_03', 2024, '한국한복진흥원 2024 세계모자전시 구성 및 학술세미나 운영 용역 제안요청서 (20240443545)', 'CAT_BOOTH',
 '세계모자전시관 구성·체험 프로그램 및 학술세미나 운영, 사업예산 90,000,000원', '제안요청서 과업');

-- 2. festivals 테이블 공식문서 수 동기화
UPDATE festivals SET official_doc_count = 2 WHERE festival_id = 'FST_REAL_01';
UPDATE festivals SET official_doc_count = 0 WHERE festival_id = 'FST_REAL_02';
UPDATE festivals SET official_doc_count = 1 WHERE festival_id = 'FST_REAL_03';

-- 3. 상주 실제 대행사(B2B) 프로젝트 1건
INSERT INTO projects (project_id, user_id, festival_id, title, stage, doc_count, updated_at) VALUES
('PRJ_REAL_01', 'USER_0003', 'FST_REAL_01', '2027 상주곶감축제·대표축제 입찰 제안서 및 안전·운영 보완안', '초안', 2, '2026-12-09 00:00:00');

-- 4. 나라장터 공식문서 ↔ 상주 부정 후기 Gap 기반 개선과제 4건
INSERT INTO actions (action_id, project_id, doc_id, category_id, official_clause, review_finding, action_title, ai_draft, extra_check_needed, evidence_review_ids, stage) VALUES
('ACT_SJ_01', 'PRJ_REAL_01', 'DOC_SJ_01', 'CAT_WAIT',
 'TFS 대형텐트(3,300㎡), 출입게이트 6개소, 슬로프 6개소 설치 및 관람객 안전·원활한 행사진행 기준 준수',
 '초대가수 팬덤 객석 100% 점령으로 어르신·지역주민 착석 불가, 접수 인력 1명 혹한기 대기, 전야제 무대 꺾임 시야 최악·구조물 등반 위험',
 '[대기 줄·안전] 객석 구역 분리 및 혼잡 분산 운영 보완',
 '① 메인 무대 객석 내 지역주민·어르신·가족 전용 구역(30%) 분리 운영 ② 출입게이트 6개소별 혼잡 유도요원 배치 및 사전 접수 창구 2배 증설 ③ 일자형 시야 확보 및 안전 펜스 의무 설치',
 '안전관리계획서 내 구역별 최대 수용 인원 기준 및 안전요원 배치도 확인 필요',
 'REV_SJ_0001,REV_SJ_0002,REV_SJ_0003', '초안'),
('ACT_SJ_02', 'PRJ_REAL_01', 'DOC_SJ_02', 'CAT_PARKING',
 '태평성대경상감영공원 일원 개최, 임시주차장 개방 및 무료 셔틀버스(09:00~23:30) 운영',
 '행사장 주차장 진입 정체·만차, 야간 메인 공연 중 셔틀 막차 시간 겹침 이탈, 상주역 연계 홍보·셔틀 안내 부재',
 '[주차·교통] 피크시간 사전 우회 유도 및 야간 셔틀 연장',
 '① 본 주차장 만차 시 진입 500m 전방에서 임시주차장 사전 우회 유도(LED+교통요원) ② 야간 메인 공연 종료 +40분까지 셔틀 연장 운행 ③ 상주역 하차 시간 연동 셔틀·안내 표지 추가',
 '상주시 교통과 협의 및 셔틀버스 증차·연장 운행 소요 예산 산출 필요',
 'REV_SJ_0010,REV_SJ_0011', '초안'),
('ACT_SJ_03', 'PRJ_REAL_01', 'DOC_SJ_03', 'CAT_BOOTH',
 '설치~철거 시설물 안전관리·유지보수 인력운영 / 세계모자전시관·체험 프로그램 운영',
 '행사장 쓰레기 적치, 경천섬 그늘·쉼터 부족, 모자 테마와 상주 지역 정체성 연관성 부족 및 연예인 위주 비판',
 '[부스·시설] 체류 편의 확충 및 상주 고유 정체성 체험 강화',
 '① 구역별 그늘막·온열 쉼터·분리수거함 2배 확충 및 1시간 단위 순회 청결 인력 배치 ② 상주 고유 자원(삼백·자전거·경상감영) 연계 체험 부스 50% 이상 의무화',
 '2027 상주시 대표축제 기본계획 및 지역 상인 참여 부스 모집 공고 연동 필요',
 'REV_SJ_0020,REV_SJ_0021', '초안'),
('ACT_SJ_04', 'PRJ_REAL_01', 'DOC_SJ_01', 'CAT_FOOD',
 '대형텐트(3,300㎡) 내 곶감 판매장·먹거리 부스 공간 조성 및 동절기 유지보수 운영',
 '인기 먹거리 부스(연돈 등) 오후 2시 조기 마감·품절, 일부 메뉴 평이한 맛 및 취식 공간 부족',
 '[먹거리] 인기 부스 시간대별 분할 공급 및 온열 취식 존 확충',
 '① 인기 먹거리 부스 오전(10~13시)·오후(14~17시) 물량 분할 공급제 도입 ② 입구·SNS 실시간 품절 안내판 운영 ③ TFS 텐트 내 온열 취식 존 확충 및 정찰제 확대',
 '참여 먹거리 업체 사전 물량 약정서 및 위생·가격 정찰제 점검표 반영 필요',
 'REV_SJ_0030,REV_SJ_0031', '초안');

SET FOREIGN_KEY_CHECKS = 1;
