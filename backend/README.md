# FestaView Backend — Flask + MySQL 8.0

> 전체 API 엔드포인트 · 권한 정책 · 응답 예시는 **[API_SPEC.md](./API_SPEC.md)**(v1.5)를 참고하세요.

---

## 최신 업데이트 요약 (2026-12-11)

1. **백엔드 v1.3 접근 권한 · 문서 격리 · 작업 저장/복원 (`10번 SQL`, `app.py`):**
   - 작업실 API 전체(`/api/projects*`)에 로그인 토큰(`Authorization: Bearer <token>`) 필수(`401`) + 본인 소유권 검사(`403` 차단) 적용
   - 비로그인 후기 조회 10건 제한 게이트(`guest_limited: true`) 적용
   - `official_docs.project_id` 추가로 프로젝트 전용 문서 격리 (타 프로젝트 대조·초안 혼입 차단)
   - `GET/PATCH/DELETE /api/projects/<id>/actions` 추가 — 초안 편집본(`edited_draft`)·초안 포함(`include_in_draft`)·검토 상태(`review_status`) 저장 및 재접속 복원
2. **구글 · 카카오 · 네이버 소셜 로그인 OAuth 2.0 (`oauth.py`):**
   - 별도 Flask Blueprint 모듈 분리 (`/api/auth/oauth/providers`, `/<provider>/login`, `/<provider>/callback`)
   - 개발자 콘솔 앱 키 발급 후 `.env` 입력 시 코드 수정 없이 즉시 활성화 (`.env.example` 참고)
3. **분석 화면용 형광펜(JS UTF-16) · 워드클라우드 집계 · 데이터 검수 보완 (`analytics.py`, `13번 SQL`):**
   - 부분 문자열 오매칭 차단(`시간대별로`, `행정체계`, `곶감도 사고`, `입장료가 없어요` 등)
   - 미분류 태그 `313건` 중 명확한 `262건` 기존 12태그로 보완 매핑(담양 `188 → 35건`, 불명확한 `51건`만 `NULL` 유지) + 날짜 미상 `24문장` `NULL` 구분
   - 워드클라우드 집계(`GET /api/festivals/<id>/terms`), 표현별 후기+형광펜(`GET /api/festivals/<id>/terms/reviews?term=...`), 형광펜 헬퍼(`POST /api/analytics/highlights`) 추가
4. **담양 전체 감성분석 교체 (`12번 SQL`) & 가상 데모 4채널 분산 (`11번 SQL`):**
   - `FST_REAL_DY_01`(담양대나무축제): KNU 5단계 감성 사전(90규칙 · 12개 태그) 적용 **긍정+부정 전체 `915문장`**(긍정 `75.6%` · 부정 `24.4%`) 공용 DB 교체 완료
   - `FST_DEMO_01~04`(가상 4개, 360건): 네이버 블로그·카페·네이버 지도·카카오맵 4채널 분산 완료 *(실제 상주 데이터 100% 원본 보존)*
5. **단위 테스트 `24 / 24` 통과 & 풀스택 E2E 검증 완료 (`tests/`):**
   - `test_auth_scope_restore.py`(5) · `test_oauth.py`(6) · `test_analytics.py`(7, 개최시기·4계절 포함) · `test_selected_evidence.py`(6) 전체 통과

---

## 주요 파일 구조 (`backend/`)

| 파일 / 폴더 | 역할 |
|---|---|
| `app.py` | Flask 메인 서버 (조회 · 인증 · 작업실 CRUD · HWPX/PDF 파싱·즉시 삭제 · AI 초안) |
| `oauth.py` | 구글 · 카카오 · 네이버 OAuth 2.0 소셜 로그인 Blueprint |
| `analytics.py` | JS UTF-16 형광펜 위치 계산 · 오매칭 방지 · 워드클라우드 표현별 집계 Blueprint |
| `evidence_selection.py` | 선택 근거 기반 AI 초안 프롬프트 범위 검증 모듈 |
| `01~16 *.sql` | MySQL 8.0 10테이블·94컬럼(전 컬럼 COMMENT) 스키마 · 상주/가상/담양 데이터 · `analysis_runs` · 마이그레이션 SQL |
| `analysis/` | KNU 5단계 감성 사전(90규칙) · 상주/담양 파이프라인 · 100문장 검증셋 · 리포트 |
| `tests/` | 단위 테스트 4종 (`24개` 테스트 케이스) |
| `API_SPEC.md` | 프론트엔드 연동용 REST API 명세서 (`v1.5`) |

---

## 팀원 빠른 실행 (Windows)

### 방법 A. 학원 공용 DB로 바로 실행 *(추천 · 로컬 MySQL 불필요)*
1. `.env.example`을 복사해 **`.env`** 생성 → 팀 내부(단톡방)에 공유된 공용 DB 접속 정보(`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`)와 `SECRET_KEY` 입력
2. 처음 1회 패키지 설치:
   ```bat
   pip install -r requirements.txt
   ```
3. **`2_서버실행.bat`** 더블클릭 → Flask 서버(`http://127.0.0.1:5000`) 실행 *(시연 중 검은 창 유지)*

> ⚠️ **주의:** 학원 공용 DB에는 `01~16 SQL`이 **이미 전부 반영**되어 있습니다. 공용 DB 연결 상태에서는 **`1_패키지설치_및_DB구축.bat` 및 `01_create_tables.sql`을 절대 실행하지 마세요!** *(테이블이 초기화됩니다)*

### 방법 B. 내 PC 로컬 MySQL로 실행
1. `.env`에 로컬 MySQL 정보(`DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_USER=root`, `DB_PASSWORD=본인비번`, `DB_NAME=festival_review`) 입력
2. **`1_패키지설치_및_DB구축.bat`** 더블클릭 (이후 필요 시 `10~13 SQL` 순차 적용)
3. **`2_서버실행.bat`** 더블클릭

> 패키지 충돌 시 가상환경 실행: `python -m venv venv` → `venv\Scripts\activate` → `pip install -r requirements.txt` → `python app.py`

---

## 자동 테스트 & 브라우저 10초 검증

### 1. 백엔드 전체 단위 테스트 (`24 / 24` 통과)
```bat
python -m unittest discover -s tests -v
```
- `test_auth_scope_restore.py` (5) — 비로그인 `401` · 타인 `403` 차단 · 프로젝트 문서 격리 · 편집본 재접속 복원 · 비로그인 10건 제한
- `test_oauth.py` (6) — 구글·카카오·네이버 OAuth 2.0 로그인·콜백·CSRF `state`·프론트 `#token` 리다이렉트
- `test_analytics.py` (7) — 오매칭 차단(`~별로` 등) · JS UTF-16 이모지 인덱스 · 이중부정 분리 · 워드클라우드 · 개최시기·4계절 분석
- `test_selected_evidence.py` (6) — 선택 근거 필터링 · 입력 검증 · 레거시 호환성

### 2. 브라우저 공개 API 동작 확인
| 순서 | 주소 | 정상 확인 포인트 |
|---|---|---|
| ① | http://127.0.0.1:5000/api/health | `"ok": true`, `festivals: 8`, `reviews: 1582`, 공용 DB 연결 확인 |
| ② | http://127.0.0.1:5000/api/festivals/FST_REAL_01/summary | 상주곶감축제 4대 항목별 긍정·부정 비율 |
| ③ | http://127.0.0.1:5000/api/festivals/FST_REAL_DY_01/summary | 담양대나무축제 915문장 4대 항목별 긍정·부정 비율 |
| ④ | http://127.0.0.1:5000/api/festivals/FST_REAL_01/terms | 워드클라우드 감성 표현별 문장 수 · `review_ids` 집계 |
| ⑤ | http://127.0.0.1:5000/api/auth/oauth/providers | 구글 · 카카오 · 네이버 OAuth 활성화 상태 및 콜백 URL |

- **축제 ID:** 가상 `FST_DEMO_01~04` / 상주 실제 `FST_REAL_01`(곶감), `FST_REAL_02`(이야기), `FST_REAL_03`(모자) / 담양 실제 `FST_REAL_DY_01`(대나무)
- **작업실 API(`/api/projects*`):** 로그인 후 발급받은 `Authorization: Bearer <token>` 헤더 필요

---

## 감성 분석 근거 · 검증 파일 (`analysis/`)
- `festival_sentiment_lexicon.csv` — KNU 5단계 축제 도메인 감성 사전 90개 규칙 (`+2 / +1 / 0 / -1 / -2` + 이중부정·안내예외)
- `run_sangju_merged_pipeline.py` / `sangju_merged_analysis_summary.json` — 상주 314문장 감성 분석 파이프라인 및 집계
- `run_damyang_pipeline.py` / `damyang_analysis_sentences.csv` / `damyang_analysis_summary.json` — 담양 915문장(긍정+부정) 전체 분석 파이프라인 및 결과
- `validation_100_sentences.csv` — 4대 항목별 25문장(총 100문장) 층화 검증셋 (이진 정확도 `83.9%`, 부정 재현율 `100%`)
- `damyang_bamboo_negative_painpoints_v2.csv` — 초기 담양 파일럿 데이터 (부정 148문장, 참고용)
- `감성분석_분류근거_및_감성사전.md` / `감성분석_100문장_검증리포트.md` — 발표 · 멘토링 근거 보고서

---

## Claude API · OAuth 키 (선택) & 보안 수칙
- **Claude API:** 키가 비어 있어도 서버는 정상 동작하며, `/actions/generate`는 기본 템플릿(`fallback_template`)으로 응답합니다.
- **소셜 로그인 키:** `.env.example`에 안내된 `GOOGLE_*`, `KAKAO_*`, `NAVER_*` 키를 `.env`에 입력하고 재시작하면 자동 활성화됩니다.
- **보안 필수:** `.env` 파일(DB 주소·계정·비밀번호·API/OAuth 키)은 `.gitignore`로 제외되어 있으며 **절대 GitHub에 Commit/Push하지 않습니다.**
