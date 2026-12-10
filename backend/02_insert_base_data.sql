SET NAMES utf8mb4;
USE festival_review;


-- 02_insert_base_data.sql : 운영항목 4 / 세부태그 12 / 가상 축제 4 / 상주 실제 축제 3

INSERT INTO `categories` (`category_id`, `category_name`, `color_hex`, `sort_order`) VALUES
  ('CAT_PARKING', '주차', '#5B21B6', 1),
  ('CAT_WAIT', '대기 줄', '#7C3AED', 2),
  ('CAT_FOOD', '먹거리', '#64748B', 3),
  ('CAT_BOOTH', '부스', '#94A3B8', 4);

INSERT INTO `tags` (`tag_id`, `category_id`, `tag_name`, `keywords`) VALUES
  ('TAG_PARK_JAM', 'CAT_PARKING', '혼잡', '막히,정체,밀리,꽉,출구,병목'),
  ('TAG_PARK_SPACE', 'CAT_PARKING', '공간 부족', '만차,자리 없,부족,빙빙,임시주차장,회차'),
  ('TAG_PARK_SAFETY', 'CAT_PARKING', '사고', '위험,접촉,부딪,보행자,어둡,유도요원'),
  ('TAG_WAIT_LONG', 'CAT_WAIT', '대기 과다', '웨이팅,오래,30분,40분,1시간,기다리'),
  ('TAG_WAIT_FLOW', 'CAT_WAIT', '동선 미흡', '섞이,안내선,좁,혼잡,뒤섞,화살표'),
  ('TAG_WAIT_ENTRY', 'CAT_WAIT', '입장 지연', '입장,팔찌,QR,체크인,교환,스캔'),
  ('TAG_FOOD_SEAT', 'CAT_FOOD', '취식 공간', '벤치,테이블,쉼터,앉을 곳,그늘막,돗자리'),
  ('TAG_FOOD_PRICE', 'CAT_FOOD', '가격', '비싸,바가지,가격,가성비,정찰제,요금'),
  ('TAG_FOOD_QUALITY', 'CAT_FOOD', '맛/위생', '식은,위생,쓰레기,맛없,맛있,특산물'),
  ('TAG_BOOTH_GUIDE', 'CAT_BOOTH', '위치/안내', '배치도,표지판,찾기,안내,지도,리플릿'),
  ('TAG_BOOTH_CROWD', 'CAT_BOOTH', '밀집', '좁,유모차,복잡,밀집,통로,휠체어'),
  ('TAG_BOOTH_PROG', 'CAT_BOOTH', '프로그램', '재료 소진,단조,체험,공예,마켓,알차');

INSERT INTO `festivals` (`festival_id`, `name`, `category`, `region`, `organizer`, `years_covered`, `analysis_period`, `valid_review_count`, `official_doc_count`, `is_primary_demo`) VALUES
  ('FST_DEMO_01', '한빛 강변 봄꽃축제', '자연/봄꽃', '가상시 한빛구', '한빛문화관광재단', '2024~2026', '2024.05 ~ 2026.05', 240, 3, 1),
  ('FST_DEMO_02', '별빛 호수 야간 미디어 페스타', '야간/미디어아트', '가상시 별빛구', '별빛시청 관광과', '2024~2026', '2024.10 ~ 2026.10', 40, 1, 0),
  ('FST_DEMO_03', '솔바람 해변 로컬 미식 대전', '먹거리/야시장', '가상도 솔바람군', '솔바람축제위원회', '2024~2026', '2024.08 ~ 2026.08', 40, 1, 0),
  ('FST_DEMO_04', '청람 숲속 가족 체험 페스티벌', '가족/체험', '가상도 청람시', '청람문화재단', '2024~2026', '2024.05 ~ 2026.05', 40, 1, 0),
  ('FST_REAL_01', '상주곶감축제', NULL, '경북 상주시', NULL, '2024~2026', '2024.12 ~ 2026.12', 235, 0, 0),
  ('FST_REAL_02', '상주이야기축제', NULL, '경북 상주시', NULL, '2026', '2026.01 ~ 2026.11', 45, 0, 0),
  ('FST_REAL_03', '상주세계모자페스티벌', NULL, '경북 상주시', NULL, '2025', '2025.06 ~ 2025.10', 27, 0, 0);
