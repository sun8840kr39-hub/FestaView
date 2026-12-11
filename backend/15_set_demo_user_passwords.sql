-- ============================================================================
-- 15_set_demo_user_passwords.sql
-- 목적: 시연용 데모 계정 USER_0001~0003에 로그인 비밀번호(werkzeug 해시) 설정
--       → 이메일+비밀번호로 /api/auth/login 로그인 가능
-- · 평문 비밀번호는 이 파일·저장소에 없음 (팀 내부로만 공유)
-- · 비밀번호를 바꾸려면: python make_15_demo_password_sql.py 로 이 파일을 다시 만들기
-- · 여러 번 실행해도 안전 (같은 값으로 덮어씀). USER_0004는 건드리지 않음
-- · DB 이름을 고정하지 않음 → 실행 전 Workbench에서 대상 스키마를 선택(USE)할 것
-- ============================================================================

UPDATE users SET password_hash = 'scrypt:32768:8:1$m6tK68kpXiSkLZau$ad9b124c09132dafba473a7fc94e07665397af71d735fd28470048d66cb1ab2e8e3b9126f284234e93ef96f89226c05186f2e50521e9b3dd5396658244d4462d' WHERE user_id = 'USER_0001';
UPDATE users SET password_hash = 'scrypt:32768:8:1$F92tu6iE1alN5vln$60f54bec1ab1125fa6bde057e81d2228979d2710f97e4e16cdaaa744edfa85d12a0c564d11c059e50d9699967b59970c770c284891d9f8efa6f1088cc042200a' WHERE user_id = 'USER_0002';
UPDATE users SET password_hash = 'scrypt:32768:8:1$IfnMNEQuERcxs5Ty$37076f7859b1ab592b6e02f547402dd8a48d39aa18318825a6a030235d51bc7fe843b2b91db0d33801d5e067f5f1892481e2ef1f7b282afdbb5b3ea723f99751' WHERE user_id = 'USER_0003';

-- 확인: 3명 모두 '설정됨'이면 정상
SELECT user_id, email, auth_provider,
       IF(password_hash IS NULL, '없음', '설정됨') AS 비밀번호
FROM users WHERE user_id IN ('USER_0001', 'USER_0002', 'USER_0003', 'USER_0004')
ORDER BY user_id;
