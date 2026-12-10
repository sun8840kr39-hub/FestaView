# FestaView (페스타뷰) — 축제 운영문서 · 방문 후기 통합 분석 플랫폼

> 동아 MX School 6회차 핵심 프로젝트 · **얼렁뚝딱팀** (`이가영` · `신윤주` · `박시윤` · `이종혁`)

축제 공식 운영문서(과업지시서 · 공고문 · RFP)와 실제 방문객 다채널 후기(블로그 · 카페 · 지도)를 4대 운영항목(**주차 · 대기 줄 · 먹거리 · 부스**)으로 대조해 **Gap(계획 대비 현장 불만)**을 도출하고, 차년도 기획 · 입찰 제안서 보완 초안을 생성하는 B2B 웹서비스입니다.

---

## 기술 스택
| 영역 | 사용 기술 |
|---|---|
| **Frontend** | `HTML5`, `CSS3`, `JavaScript (Vanilla)` (`1440px` 반응형 디자인 시스템) |
| **Backend** | `Python 3`, `Flask`, `flask-cors`, `pymysql`, `pypdf`, `zipfile / xml (HWPX)` |
| **Database** | **`MySQL 8.0`** (`festival_review` 공식 9개 정규화 테이블, `utf8mb4` · InnoDB) |
| **텍스트 마이닝 · 감성분석** | KNU 5단계 점수 체계(`+2 / +1 / 0 / -1 / -2`) 기반 **축제 도메인 감성 사전 90개 규칙**, 이중부정 반전 · 안내문구 예외 · 동음이의어 필터 |
| **AI / 보안** | LLM API (`Claude` + 템플릿 Fallback 이중화), 문서 업로드 **개인정보(PII) 자동 마스킹** 및 **원본 파일 즉시 삭제** |

---

## 폴더 구조
```text
FestaView/
├── backend/
│   ├── app.py                                      # Flask REST API 서버 (15개 엔드포인트, HWPX·PII·프로젝트 CRUD 포함)
│   ├── API_SPEC.md                                 # 프론트 연동용 전체 API 명세서 (v1.2)
│   ├── 01_create_tables.sql ~ 09_insert_sangju...  # MySQL 8.0 9테이블 DDL + 가상 360건 + 상주 314문장 + 공식문서 9건
│   ├── setup_db.py / run_hwpx_demo.py              # DB 자동 구축 및 실제 나라장터 HWPX 업로드 시연 스크립트
│   ├── 1_패키지설치_및_DB구축.bat                   # [Step 1] 패키지 설치 + MySQL 자동 적재
│   ├── 2_서버실행.bat                              # [Step 2] Flask 실행 + /api/health, /compare 자동 오픈
│   ├── 3_HWPX_업로드_시연.bat                      # [Step 3] 나라장터 HWPX 업로드·마스킹·원본삭제 시연
│   ├── 팀원_실행가이드.md                           # 팀원용 로컬 실행 가이드
│   ├── analysis/
│   │   ├── festival_sentiment_lexicon.csv          # 축제 도메인 감성 사전 (90개 규칙, +2~-2)
│   │   ├── run_sangju_merged_pipeline.py           # 토큰 점수 합산 · 4대 항목 감성분석 파이프라인
│   │   ├── sangju_merged_analysis_summary.json     # 상주 314문장 등급 분포 및 항목별 평균 점수
│   │   └── 감성분석_분류근거_및_감성사전.md         # 12/10 기술 멘토링 피드백 반영 분류 근거 보고서
│   └── sample_docs/
│       └── 과업지시서_2027_상주곶감축제_TFS.hwpx    # 실제 나라장터 공식문서 시연 샘플
└── frontend/
    └── workspace.html                              # 내 축제 작업실 (SCR_04~05, 추가 화면 순차 반영)
```

---

## 빠른 실행 방법 (Windows)

### 1. 백엔드 · MySQL DB 실행
1. `backend/.env.example`을 복사해 `backend/.env` 생성 후 본인 `DB_PASSWORD` 입력
2. `backend/1_패키지설치_및_DB구축.bat` 더블클릭 (`pip install` + MySQL `festival_review` 9테이블 자동 적재)
3. `backend/2_서버실행.bat` 더블클릭 (`http://127.0.0.1:5000/api/health`, `/api/projects/PRJ_REAL_01/compare` 자동 오픈)
4. `backend/3_HWPX_업로드_시연.bat` 더블클릭 (실제 나라장터 `.hwpx` 업로드 · PII 마스킹 · 원본 즉시 삭제 시연)

### 2. 프론트엔드 화면 확인
- `frontend/workspace.html` 파일을 브라우저에서 직접 열거나 VS Code **Live Server**로 실행합니다.

---

## 팀 Git 협업 규칙
1. **작업 전 최신화:** 작업 시작 전 항상 `git pull origin main`으로 팀원 변경사항을 먼저 반영합니다.
2. **폴더 분리 작업:** 프론트엔드는 `frontend/`, 백엔드·DB·분석은 `backend/` 내부에서 작업하여 충돌을 최소화합니다.
3. **커밋 메시지 컨벤션:**
   - `feat:` 새 기능 구현 (예: `feat(frontend): connect workspace API`)
   - `fix:` 버그·오류 수정 (예: `fix(backend): handle empty HWPX section`)
   - `docs:` 문서·README·명세서 수정
   - `refactor:` 구조·코드 정리
4. **보안 수칙 (필수):** `.env` 파일, DB 비밀번호, API 키, 개인정보가 포함된 원본 데이터는 절대 Commit/Push하지 않습니다. (`.gitignore` 유지)

---

자세한 API 명세와 실행 방법은 `backend/API_SPEC.md`, `backend/팀원_실행가이드.md`, `backend/analysis/감성분석_분류근거_및_감성사전.md`를 참고하세요.
