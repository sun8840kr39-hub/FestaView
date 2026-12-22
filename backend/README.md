# FestaView Backend — Flask + MySQL 8.0

> 전체 API 엔드포인트 · 권한 정책 · 응답 예시는 **[API_SPEC.md](./API_SPEC.md)**(v1.7)를 참고하세요.

---

## 최신 업데이트 요약 (2026-12-22)

1. **실제 Gemini AI 연동 · 계정별 과제/편집 초안 다중 기기 DB 동기화 (`gemini_draft.py` · `saved_tasks.py` · `project_drafts.py` · `21~22번 SQL`):**
   - **Gemini AI 실제 초안 생성 (`gemini-3.5-flash-lite`):** 행사 조건(`event_conditions.py`)·공식 조항·선택 부정 후기를 반영한 Structured JSON 생성, 일시 오류(`500/502/503/504`) 최대 3회 자동 재시도 및 API 키·응답 원문 비노출 안전 로깅 적용 (`Claude / Gemini → Fallback` 이중화)
   - **계정별 저장 과제 DB 동기화 (`21번 SQL` · `/api/saved-tasks`):** 브라우저 `localStorage` 한계 해결, 타 PC 동일 계정(`team@festaview.test`) 동기화 실검증 완료
   - **프로젝트 편집 초안 다중 기기 동기화 (`22번 SQL` · `project_drafts.py`):** 리비전 충돌 검사 기반 편집 초안 영구 저장
2. **Enterprise 작업실 협업 Blueprint & Pro 이용 방식 구분 (`collaboration.py` · `20번 SQL` · `API_SPEC v1.7`):**
   - **조직·팀원** (`/api/orgs`, 초대·수락·제거), **프로젝트 역할 권한** (`admin|editor|viewer`, `viewer` 수정·삭제 API `403` 차단), **초안 검토** (`작성 중|검토 요청|보완 요청|승인` + 요청자·승인자·시각 저장·의견), **변경 이력·버전 백업/복원** (`/history`, `/versions`, `/restore`) 총 16개 엔드포인트 별도 Blueprint 구현
   - **Pro 단건/정기 구분 & 시연 계정 구성:** 로그인·회원가입·`/api/auth/me` 응답 `user` 객체에 `subscription_mode` (`"SINGLE" | "RECURRING" | null`) 반환 (`김한빛` `ENTERPRISE` / `이솔바람` `PRO·SINGLE` / `박별빛` `PRO·RECURRING`)
   - **기존 작업실 API 역할 권한 연결 (`app.py`) & 공용 DB `20번 SQL` 적용 완료:** 소유자=admin, 참여자=`project_members.role`. 열람자는 조회만(수정·삭제·자료 등록·초안 생성 `403`), 프로젝트 삭제는 admin만. 기존 PATCH의 `확정/승인` 우회 차단(`409`, 승인은 `review-status`로만), 재생성 직전 초안 자동 버전 보관 · 변경 이력 기록 *(협업 6개 테이블 및 검토 상태 값 `작성 중/검토 요청/보완 요청/승인` 공용 DB 반영 완료)*
2. **감성 사전 최종 정밀화(`KNU-5pt-v1.4.2`, 132개 규칙) & 공용 DB 확정 (`17~19, 23~24번 SQL`, `analytics.py`):**
   - `v1.3 / v1.3.1` (`17~18번 SQL`): 과광범위 단독 어근(`기다리`·`오래`·`없어/없다`) 제거 및 실제 불만 구문(`할 수 없었`·`정신이 없`) 복원, 파이프라인·프론트 단일 사전 통합
   - `v1.4 ~ v1.4.2` (`19, 23~24번 SQL`): 순수 팁·사전 안내 중립 제외 + 이중부정 긍정 보정 + `'사고(구매)'`·`'품절 없는'`·일반 문맥 오분류 51건 정리(담양 39건 · 상주곶감 12건)
   - **최종 확정 수치:** 전체 8개 축제 `1,315건`(실제 4곳 `955건` · 데모 `360건`) / 담양 `730문장`(긍정 `675` · 부정 `55` · **`7.5%`**, 담양 주차 `104문장` 중 부정 `27` [`26.0%`]) / 상주 3종 `225문장`(곶감 `166건·부정 28 [16.9%]` · 이야기 `38건·10.5%` · 모자 `21건·28.6%`)
3. **4종 로그인 풀스택 실검증 완료 (`oauth.py` · `15번 SQL`):**
   - 이메일(`Festa2026!`) + **카카오 · 네이버 · 구글 OAuth 2.0** (`React+Vite` `/auth/login` ↔ Flask ↔ 학원 공용 DB 실계정 저장·리다이렉트 검증 완료)
4. **공식문서 단일 문단 분류 보완 & 분석 화면 API (`app.py`, `analytics.py`):**
   - 한 문단 자료도 번호·문장 단위로 조항별 분류(`test_classify_text.py`), JS UTF-16 형광펜(`highlights`) · 워드클라우드(`/terms`, `/terms/reviews`) · 개최일 대조/시기(`/timing`) · 4계절 감성 비교(`/analytics/seasons`)
5. **단위 테스트 `72 / 72` 통과 (`tests/` 11종):**
   - `test_analytics.py` · `test_auth_scope_restore.py` · `test_classify_text.py` · `test_collaboration.py` · `test_event_conditions.py` · `test_gemini_draft.py` · `test_oauth.py` · `test_project_drafts.py` · `test_saved_tasks.py` · `test_selected_evidence.py` · `test_timing_global.py` 전체 `72개` 테스트 통과

---

## 주요 파일 구조 (`backend/`)

| 파일 / 폴더 | 역할 |
|---|---|
| `app.py` | Flask 메인 서버 (조회 · 인증 · 작업실 CRUD · HWPX/PDF 파싱·즉시 삭제 · AI 초안) |
| `oauth.py` | 구글 · 카카오 · 네이버 OAuth 2.0 소셜 로그인 Blueprint |
| `analytics.py` | JS UTF-16 형광펜 위치 계산 · 오매칭 방지 · 워드클라우드 표현별 집계 Blueprint |
| `collaboration.py` | Enterprise 협업 Blueprint (조직·팀원 · 프로젝트 권한 · 초안 검토 · 변경 이력·버전 복원) |
| `gemini_draft.py` | Gemini API 서버 전용 연동 (Structured JSON · 500/502/503/504 3회 재시도 · 안전 로깅) |
| `saved_tasks.py` / `project_drafts.py` | 계정별 저장 과제(`/api/saved-tasks`) 및 편집 초안 다중 기기 DB 동기화 모듈 |
| `event_conditions.py` / `evidence_selection.py` | 행사 조건 검증 및 선택 근거 기반 AI 초안 프롬프트 범위 검증 모듈 |
| `01~24 *.sql` | MySQL 8.0 총 19테이블·155컬럼(기본 10 + 협업 6 + 저장과제 2 + 편집초안 1, `23~24` v1.4.2 정제 SQL · `fix_local_sql20.py` 포함) |
| `analysis/` | KNU 5단계 감성 사전(`v1.4.2` 132규칙) · 상주/담양 파이프라인 · 100문장 검증셋 · 리포트 |
| `tests/` | 단위 테스트 11종 (`72개` 테스트 케이스) |
| `API_SPEC.md` | 프론트엔드 연동용 REST API 명세서 (`v1.7`) |

---

## 팀원 빠른 실행 (Windows)

### 방법 A. 학원 공용 DB로 바로 실행 *(추천 · 로컬 MySQL 불필요)*
1. `.env.example`을 복사해 **`.env`** 생성 → 팀 내부(단톡방)에 공유된 공용 DB 접속 정보(`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`)와 `SECRET_KEY` 입력
2. 처음 1회 패키지 설치:
   ```bat
   pip install -r requirements.txt
   ```
3. **`2_서버실행.bat`** 더블클릭 → Flask 서버(`http://127.0.0.1:5000`) 실행 *(시연 중 검은 창 유지)*

> ⚠️ **주의:** 학원 공용 DB에는 `01~24 SQL`이 반영되어 있습니다. 공용 DB 연결 상태에서는 **`1_패키지설치_및_DB구축.bat` 및 `01_create_tables.sql`을 절대 실행하지 마세요!** *(테이블이 초기화됩니다)*

### 방법 B. 내 PC 로컬 MySQL로 실행
1. `.env`에 로컬 MySQL 정보(`DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_USER=root`, `DB_PASSWORD=본인비번`, `DB_NAME=festival_review`) 입력
2. **`1_패키지설치_및_DB구축.bat`** 더블클릭 (이후 필요 시 `10~13 SQL` 순차 적용)
3. **`2_서버실행.bat`** 더블클릭

> 패키지 충돌 시 가상환경 실행: `python -m venv venv` → `venv\Scripts\activate` → `pip install -r requirements.txt` → `python app.py`

---

## 자동 테스트 & 브라우저 10초 검증

### 1. 백엔드 전체 단위 테스트 (`72 / 72` 통과)
```bat
python -m unittest discover -s tests -v
```
- `test_analytics.py` — 오매칭 차단(`~별로`·`'사고'`·`'품절 없는'`·일반 문맥 등) · JS UTF-16 이모지 인덱스 · 이중부정 분리 · v1.4.2 중립예외 · 워드클라우드 · 개최시기·4계절 분석
- `test_timing_global.py` — 전체 실제 축제 통합 시기·환경별 분포 분석 검증
- `test_auth_scope_restore.py` — 비로그인 `401` · 타인 `403` 차단 · 프로젝트 문서 격리 · 편집본 재접속 복원 · 협업 역할별(`viewer`/`editor`/`admin`) 권한 및 `PATCH` 승인 우회 `409`
- `test_classify_text.py` — 공식문서 단일 문단·번호 목록 조항별 분류 검증
- `test_collaboration.py` — 조직 초대/수락/제거 · 프로젝트 역할(`viewer` `403` 차단) · 초안 검토 승인/의견 · 버전 백업/복원 · `subscription_mode`
- `test_event_conditions.py` / `test_selected_evidence.py` — 행사 조건 검증 · 선택 근거 필터링 · 레거시 호환성
- `test_gemini_draft.py` — Gemini Structured JSON 요청/응답 · `500/502/503/504` 3회 자동 재시도 · API 키/응답 원문 비노출 안전 로깅
- `test_oauth.py` — 구글·카카오·네이버 OAuth 2.0 로그인·콜백·CSRF `state`·프론트 `#token` 리다이렉트
- `test_saved_tasks.py` / `test_project_drafts.py` — 계정별 저장 과제 DB 동기화(`21번 SQL`) 및 편집 초안 다중 기기 리비전 충돌 검사(`22번 SQL`)

### 2. 브라우저 공개 API 동작 확인
| 순서 | 주소 | 정상 확인 포인트 |
|---|---|---|
| ① | http://127.0.0.1:5000/api/health | `"ok": true`, `festivals: 8`, `reviews: 1315`, 공용 DB 연결 확인 |
| ② | http://127.0.0.1:5000/api/festivals/FST_REAL_01/summary | 상주곶감축제 166문장(부정 16.9%) 4대 항목별 긍정·부정 비율 (`v1.4.2` 확정) |
| ③ | http://127.0.0.1:5000/api/festivals/FST_REAL_DY_01/summary | 담양대나무축제 730문장(부정 7.5%) 4대 항목별 비율 (주차 104문장 중 부정 27 · 26.0%) |
| ④ | http://127.0.0.1:5000/api/festivals/FST_REAL_01/terms | 워드클라우드 감성 표현별 문장 수 · `review_ids` 집계 |
| ⑤ | http://127.0.0.1:5000/api/auth/oauth/providers | 구글 · 카카오 · 네이버 OAuth 활성화 상태 및 콜백 URL |

- **축제 ID:** 가상 `FST_DEMO_01~04` / 상주 실제 `FST_REAL_01`(곶감), `FST_REAL_02`(이야기), `FST_REAL_03`(모자) / 담양 실제 `FST_REAL_DY_01`(대나무)
- **작업실 API(`/api/projects*`):** 로그인 후 발급받은 `Authorization: Bearer <token>` 헤더 필요

---

## 감성 분석 근거 · 검증 파일 (`analysis/`)
- `festival_sentiment_lexicon.csv` — KNU 5단계 축제 도메인 감성 사전 `KNU-5pt-v1.4.2` 132개 규칙 (`+2 / +1 / 0 / -1 / -2` + 이중부정·안내·일반문맥 예외)
- `run_sangju_merged_pipeline.py` / `sangju_merged_analysis_summary.json` — 상주 감성 분석 파이프라인 (`analytics.py` 단일 사전 공유, 공용 DB 확정 225문장)
- `run_damyang_pipeline.py` / `damyang_analysis_sentences.csv` / `damyang_analysis_summary.json` — 담양 전체 분석 파이프라인 (`analytics.py` 단일 사전 공유, 공용 DB 확정 730문장 · 부정 7.5%)
- `validation_100_sentences.csv` — 4대 항목별 25문장(총 100문장) 층화 검증셋 (이진 정확도 `83.9%`, 부정 재현율 `100%`)
- `damyang_bamboo_negative_painpoints_v2.csv` — 초기 담양 파일럿 데이터 (부정 148문장, 참고용)
- `감성분석_분류근거_및_감성사전.md` / `감성분석_100문장_검증리포트.md` — 발표 · 멘토링 근거 보고서

---

## AI API (Gemini / Claude) · OAuth 키 & 보안 수칙
- **AI 초안 생성 (`LLM_PROVIDER`):** `.env`에 `LLM_PROVIDER=gemini`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `GEMINI_API_KEY` (또는 `ANTHROPIC_API_KEY`)를 설정하면 실제 AI가 초안을 생성합니다. 키가 없거나 3회 재시도 후에도 실패하면 기본 템플릿(`fallback_template`)으로 안전하게 응답합니다. *(설정 가이드: `GEMINI_SETUP.md`, 연결 테스트: `python check_gemini.py`)*
- **소셜 로그인 키:** `.env.example`에 안내된 `GOOGLE_*`, `KAKAO_*`, `NAVER_*` 키를 `.env`에 입력하고 재시작하면 자동 활성화됩니다.
- **보안 필수:** `.env` 파일(DB 주소·계정·비밀번호·API/OAuth 키)은 `.gitignore`로 제외되어 있으며 **절대 GitHub에 Commit/Push하지 않습니다.**
