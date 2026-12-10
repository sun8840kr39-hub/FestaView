# FestaView Backend — Flask + MySQL 8.0

> 전체 API 엔드포인트 · 파라미터 · 응답 예시는 **[API_SPEC.md](./API_SPEC.md)**(v1.2)를 참고하세요.

---

## 최신 업데이트 요약 (2026-12-10 · v1.2)
1. **학원 공용 MySQL 8.0 DB 전환 완료:** `01~09 SQL` 9개 테이블(가상 4개 + 상주 실제 3개 = 667건 후기 · 314문장 · 공식문서 9건 · 프로젝트 4건 · Gap 8건) 적재 완료 *(접속 정보는 팀 내부 공유, `.env`에 입력)*
2. **문서 업로드 확장 & 보안 강화:** `POST /api/projects/<id>/docs`에 **`.hwpx` 한글 파싱** + **개인정보(PII) 자동 마스킹** + **원본 파일 즉시 삭제** 적용 (`PDF · HWPX · TXT` + 직접 입력)
3. **프로젝트 CRUD 완성 (`SCR_04` `⋮` 메뉴):** `PATCH /api/projects/<id>`(수정), `POST /api/projects/<id>/duplicate`(복제), `DELETE /api/projects/<id>`(삭제) 추가
4. **감성 사전 & 100문장 검증셋 (`analysis/`):** KNU 5단계(`+2~-2`) 축제 감성 사전 90개 규칙 · 점수 합산 파이프라인 · 4대 항목별 25문장(총 100문장) 검증셋(이진 정확도 `83.9%`, 부정 재현율 `100%`) 반영
5. **프론트엔드 실연동 검증 완료:** `frontend/workspace.html` ↔ Flask ↔ 공용 DB E2E 테스트 통과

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

## 브라우저 10초 동작 확인
| 순서 | 주소 | 정상 확인 포인트 |
|---|---|---|
| ① | http://127.0.0.1:5000/api/health | `"ok": true`, `reviews: 667`, `official_docs: 9`, `projects: 4`, `actions: 8` |
| ② | http://127.0.0.1:5000/api/projects/PRJ_REAL_01/compare | 나라장터 실제 공고문 ↔ 상주곶감축제 후기 4대 항목 Gap 대조 |
| ③ | http://127.0.0.1:5000/api/festivals/FST_REAL_01/summary | 상주곶감축제 4대 항목별 긍정·부정 비율 |
| ④ | http://127.0.0.1:5000/api/festivals/FST_REAL_01/reviews?limit=10 | 후기 10건 페이지네이션 + `total: 235` |

- **축제 ID:** 가상 `FST_DEMO_01~04` / 상주 실제 `FST_REAL_01`(곶감), `FST_REAL_02`(이야기), `FST_REAL_03`(모자)

---

## 감성 분석 근거 · 검증 파일 (`analysis/`)
- `festival_sentiment_lexicon.csv` — 축제 도메인 감성 사전 90개 규칙 (`+2 / +1 / 0 / -1 / -2` + 이중부정·안내예외)
- `run_sangju_merged_pipeline.py` — 토큰 점수 합산 · 동음이의어 예외 처리 파이프라인
- `validation_100_sentences.csv` — 4대 항목별 25문장(총 100문장) 층화 검증셋
- `감성분석_분류근거_및_감성사전.md` / `감성분석_100문장_검증리포트.md` — 발표 · 멘토링 근거 보고서

---

## Claude API 키 (AI 보완 초안용 · 선택)
- 키가 비어 있어도 서버는 정상 동작하며, `/actions/generate`는 기본 템플릿(`generator: "fallback_template"`)으로 응답합니다.
- 실제 LLM 생성을 쓰려면 `.env`의 `ANTHROPIC_API_KEY=`에 키를 입력 후 서버를 재시작하세요. *(키 값은 `.env`에만 보관)*

## Postman 테스트 (`postman_collection.json`)
- Postman에서 `postman_collection.json`을 Import하면 회원가입·로그인(토큰 자동 저장)·프로젝트 CRUD·문서 업로드·AI 초안까지 모든 `GET/POST` API를 순서대로 테스트할 수 있습니다.

---

## 자주 나는 오류 & 보안 수칙
- `Access denied for user`: `.env`의 `DB_USER` / `DB_PASSWORD` 앞뒤 공백 및 오타 확인
- `Can't connect to MySQL server`: 로컬 실행 시 Windows 서비스에서 `MySQL80` 시작, 공용 DB 실행 시 포트(`DB_PORT`) 확인
- `cryptography package is required`: `pip install -r requirements.txt` 재실행
- **보안 필수:** `.env` 파일(DB 주소·계정·비밀번호·API 키)은 `.gitignore`로 제외되어 있으며 **절대 GitHub에 Commit/Push하지 않습니다.**
