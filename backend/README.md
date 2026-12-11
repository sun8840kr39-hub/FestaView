# FestaView Backend — Flask + MySQL 8.0

> 전체 API 엔드포인트 · 파라미터 · 응답 예시는 **[API_SPEC.md](./API_SPEC.md)**(v1.2)를 참고하세요.

---

## 최신 업데이트 요약 (2026-12-11)
1. **선택 근거 기반 초안 생성 & 단위 테스트 추가 (`12/11`):** `evidence_selection.py` + `tests/test_selected_evidence.py` (선택된 후기 근거만 프롬프트에 반영하는 로직 및 **단위 테스트 6/6 통과**)
2. **프론트엔드 풀스택 연동 검증 완료 (`12/11`):** React 앱(`frontend/view_project`) + 작업실(`frontend/workspace.html`) ↔ Flask ↔ 학원 공용 MySQL DB 전 화면 E2E 0에러 통과
3. **담양 파일럿 데이터 추가 (`12/11`):** `analysis/damyang_bamboo_negative_painpoints_v2.csv` (148문장, 개인정보 0건) 추가 — 기획서 내 담양 파일럿 + 상주 실제 + 100문장 검증셋 풀세트 구비
4. **학원 공용 MySQL 8.0 DB 전환 (`12/10`):** `01~09 SQL` 9개 테이블(가상 4개 + 상주 실제 3개 = 667건 후기 · 314문장 · 공식문서 · 프로젝트 · Gap) 적재 완료 *(접속 정보는 팀 내부 공유, `.env`에 입력)*
5. **문서 업로드 보안 & 프로젝트 CRUD (`12/10`):** `.hwpx` 한글 파싱 · 개인정보(PII) 자동 마스킹 · 원본 파일 즉시 삭제 (`PDF · HWPX · TXT` + 직접 입력) 및 `SCR_04` 프로젝트 수정(`PATCH`)·복제(`POST /duplicate`)·삭제(`DELETE`) 반영

---

## 팀원 빠른 실행 (Windows)

### 방법 A. 학원 공용 DB로 바로 실행 *(추천 · 로컬 MySQL 불필요)*
1. `.env.example`을 복사해 **`.env`** 생성 → 팀 내부(단톡방)에 공유된 공용 DB 접속 정보(`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`)와 `SECRET_KEY` 입력 *(SQL 재실행 불필요)*
2. 처음 1회 패키지 설치:
   ```bat
   pip install -r requirements.txt
   ```
3. **`2_서버실행.bat`** 더블클릭 → Flask 서버 실행 + 브라우저에 `/api/health`, `/api/projects/PRJ_REAL_01/compare` 자동 오픈 *(시연 중 검은 창 유지)*
4. *(선택)* **`3_HWPX_업로드_시연.bat`** 더블클릭 → `sample_docs/과업지시서_2027_상주곶감축제_TFS.hwpx` 업로드 · PII 마스킹 · 원본 즉시 삭제 · 3개 항목 자동 분류 시연

### 방법 B. 내 PC 로컬 MySQL로 실행
1. `.env`에 로컬 MySQL 정보(`DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_USER=root`, `DB_PASSWORD=본인비번`, `DB_NAME=festival_review`) 입력
2. **`1_패키지설치_및_DB구축.bat`** 더블클릭 → 패키지 설치 + `01~09 SQL` 자동 적재
3. **`2_서버실행.bat`** 더블클릭

> 패키지 충돌 시 가상환경 실행: `python -m venv venv` → `venv\Scripts\activate` → `pip install -r requirements.txt` → `python app.py`

---

## 자동 테스트 & 브라우저 10초 검증

### 1. 백엔드 단위 테스트 (`tests/`)
```bat
python -m unittest discover -s tests -v
```
- `test_selected_evidence.py` — 선택 근거 필터링·입력 검증·레거시 호환성 **6개 테스트 전체 통과**

### 2. 브라우저 API 동작 확인
| 순서 | 주소 | 정상 확인 포인트 |
|---|---|---|
| ① | http://127.0.0.1:5000/api/health | `"ok": true`, `reviews: 667`, `festivals: 7`, 공용 DB 연결 확인 |
| ② | http://127.0.0.1:5000/api/projects/PRJ_REAL_01/compare | 나라장터 실제 공고문 ↔ 상주곶감축제 후기 4대 항목 Gap 대조 |
| ③ | http://127.0.0.1:5000/api/festivals/FST_REAL_01/summary | 상주곶감축제 4대 항목별 긍정·부정 비율 |
| ④ | http://127.0.0.1:5000/api/festivals/FST_REAL_01/reviews?limit=10 | 후기 10건 페이지네이션 + `total: 235` |

- **축제 ID:** 가상 `FST_DEMO_01~04` / 상주 실제 `FST_REAL_01`(곶감), `FST_REAL_02`(이야기), `FST_REAL_03`(모자)

---

## 감성 분석 근거 · 검증 · 파일럿 파일 (`analysis/`)
- `festival_sentiment_lexicon.csv` — 축제 도메인 감성 사전 90개 규칙 (`+2 / +1 / 0 / -1 / -2` + 이중부정·안내예외)
- `run_sangju_merged_pipeline.py` — 토큰 점수 합산 · 동음이의어 예외 처리 파이프라인
- `sangju_merged_analysis_summary.json` — 상주 314문장 등급 분포 및 항목별 평균 점수
- `validation_100_sentences.csv` — 4대 항목별 25문장(총 100문장) 층화 검증셋 (이진 정확도 `83.9%`, 부정 재현율 `100%`)
- `damyang_bamboo_negative_painpoints_v2.csv` — 담양 대나무축제 초기 파일럿 데이터 (부정 148문장)
- `감성분석_분류근거_및_감성사전.md` / `감성분석_100문장_검증리포트.md` — 발표 · 멘토링 근거 보고서

---

## Claude API 키 (AI 보완 초안용 · 선택) & Postman
- **Claude API:** 키가 비어 있어도 서버는 정상 동작하며, `/actions/generate`는 기본 템플릿(`generator: "fallback_template"`)으로 응답합니다. 실제 LLM 생성 시 `.env`의 `ANTHROPIC_API_KEY=`에 키 입력 후 재시작하세요.
- **Postman (`postman_collection.json`):** Import하면 회원가입·로그인(토큰 자동 저장)·프로젝트 CRUD·문서 업로드·AI 초안까지 전체 API를 순서대로 테스트할 수 있습니다.

---

## 자주 나는 오류 & 보안 수칙
- `Access denied for user`: `.env`의 `DB_USER` / `DB_PASSWORD` 앞뒤 공백 및 오타 확인
- `Can't connect to MySQL server`: 로컬 실행 시 Windows 서비스 `MySQL80` 시작, 공용 DB 실행 시 포트(`DB_PORT`) 확인
- `cryptography package is required`: `pip install -r requirements.txt` 재실행
- **보안 필수:** `.env` 파일(DB 주소·계정·비밀번호·API 키)은 `.gitignore`로 제외되어 있으며 **절대 GitHub에 Commit/Push하지 않습니다.**
