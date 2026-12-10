# FestaView (페스타뷰) — 축제 운영문서 · 방문 후기 통합 분석 플랫폼

> 동아 MX School 6회차 핵심 프로젝트 · **얼렁뚝딱팀** (`이가영` · `신윤주` · `박시윤` · `이종혁`)

축제 공식 운영문서(과업지시서 · 공고문 · RFP)와 실제 방문객 다채널 후기(블로그 · 카페 · 지도)를 4대 운영항목(**주차 · 대기 줄 · 먹거리 · 부스**)으로 대조해 **Gap(계획 대비 현장 불만)**을 도출하고, 차년도 기획 · 입찰 제안서 보완 초안을 생성하는 B2B 웹서비스입니다.

---

## 팀원 및 역할
| 이름 | 담당 영역 |
|---|---|
| **이가영** *(팀장)* | 기획 · UI/UX · 프론트엔드 · 일정 관리 |
| **신윤주** | 기획 · UI/UX · 프론트엔드 (`workspace.html` 등) |
| **박시윤** | 데이터 수집 · 전처리 · 백엔드 · MySQL DB 설계/연동 |
| **이종혁** | 텍스트 마이닝 · 감성 분석(감성 사전 · 100문장 검증) · 백엔드(HWPX · CRUD) · 문서 |

---

## 확정 기술 스택
| 영역 | 사용 기술 |
|---|---|
| **Frontend** | `HTML5`, `CSS3`, `JavaScript (Vanilla)` (`1440px` 반응형 디자인 시스템) |
| **Backend** | `Python 3`, `Flask`, `flask-cors`, `pymysql`, `pypdf`, `zipfile / xml (HWPX)` |
| **Database** | **`MySQL 8.0`** (공식 9개 정규화 테이블, `utf8mb4` · InnoDB, 학원 공용 DB 구축 완료) |
| **텍스트 마이닝 · 감성분석** | KNU 5단계(`+2 / +1 / 0 / -1 / -2`) 기반 **축제 도메인 감성 사전 90개 규칙**, 토큰 점수 합산 · 이중부정 반전 · **100문장 검증셋**(이진 정확도 `83.9%`, 부정 탐지 재현율 `100%`) |
| **AI / 보안** | LLM API (`Claude` + 템플릿 Fallback 이중화), 업로드 문서 **개인정보(PII) 자동 마스킹** 및 **원본 파일 즉시 삭제** |

---

## 폴더 구조
```text
FestaView/
├── backend/
│   ├── app.py                                      # Flask REST API 서버 (14개 API + /api/health, HWPX·PII·CRUD 반영)
│   ├── API_SPEC.md                                 # 프론트 연동용 전체 API 명세서 (v1.2)
│   ├── README.md                                   # 백엔드 상세 실행 및 테스트 가이드
│   ├── 팀원_실행가이드.md                           # 팀원용 로컬/시연 가이드
│   ├── 01_create_tables.sql ~ 09_insert_sangju...  # MySQL 8.0 9테이블 DDL + 가상 360건 + 상주 314문장 + 공식문서 9건
│   ├── setup_db.py / run_hwpx_demo.py              # DB 자동 적재 및 실제 나라장터 HWPX 업로드 시연 스크립트
│   ├── 1_패키지설치_및_DB구축.bat                   # [로컬 DB용] 패키지 설치 + MySQL 자동 적재
│   ├── 2_서버실행.bat                              # Flask 실행 + /api/health, /compare 자동 오픈
│   ├── 3_HWPX_업로드_시연.bat                      # 나라장터 HWPX 업로드·마스킹·원본삭제 시연
│   ├── analysis/
│   │   ├── festival_sentiment_lexicon.csv          # 축제 도메인 감성 사전 (90개 규칙, +2~-2)
│   │   ├── run_sangju_merged_pipeline.py           # 토큰 점수 합산 · 4대 항목 감성분석 파이프라인
│   │   ├── sangju_merged_analysis_summary.json     # 상주 314문장 등급 분포 및 항목별 평균 점수
│   │   ├── validation_100_sentences.csv            # 4대 항목별 25문장(총 100문장) 층화 검증셋
│   │   ├── 감성분석_분류근거_및_감성사전.md         # 12/10 피드백 반영 감성 사전 분류 근거 보고서
│   │   └── 감성분석_100문장_검증리포트.md           # 100문장 혼동행렬 · 정확도 · 오분류 분석 리포트
│   └── sample_docs/
│       └── 과업지시서_2027_상주곶감축제_TFS.hwpx    # 실제 나라장터 공식문서 시연 샘플
└── frontend/
    └── workspace.html                              # 내 축제 작업실 (SCR_04~05, Flask REST API 실시간 연동 완료)
```

---

## 팀원 빠른 실행 가이드 (Windows)

### 방법 A. 학원 공용 DB로 바로 실행 *(추천 · 로컬 MySQL 설치 불필요)*
1. 저장소 클론 후 최신화: `git pull origin main`
2. `backend/.env.example`을 복사해 `backend/.env` 생성 → **팀 내부(단톡방)에 공유된 학원 공용 DB 접속 정보**와 `SECRET_KEY` 입력 *(이미 9개 테이블이 적재되어 있어 SQL 재실행 불필요)*
3. `backend/` 폴더에서 패키지 1회 설치 후 서버 실행:
   ```bat
   pip install -r requirements.txt
   ```
   → **`backend/2_서버실행.bat`** 더블클릭 (`http://127.0.0.1:5000/api/health` 정상 확인)
4. **`frontend/workspace.html`**을 브라우저(또는 VS Code Live Server)로 열면 상단 배지에 `서버 연결됨 · DB 데이터`가 표시되며 실시간 연동됩니다.
   - *(선택)* 서버가 켜진 상태에서 **`backend/3_HWPX_업로드_시연.bat`** 더블클릭 시 실제 나라장터 `.hwpx` 업로드·PII 마스킹·원본 즉시 삭제 시연 가능

### 방법 B. 내 PC 로컬 MySQL로 실행
1. `backend/.env`에 본인 로컬 MySQL 비밀번호(`DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_NAME=festival_review`) 입력
2. **`backend/1_패키지설치_및_DB구축.bat`** 더블클릭 → **`backend/2_서버실행.bat`** 더블클릭

---

## 팀 Git 협업 규칙
1. **작업 전 최신화:** 작업 시작 전 항상 `git pull origin main`으로 팀원 변경사항을 먼저 반영합니다.
2. **폴더 분리 작업:** 프론트엔드는 `frontend/`, 백엔드·DB·분석은 `backend/` 내부에서 작업하여 충돌을 최소화합니다.
3. **커밋 메시지 컨벤션:**
   - `feat:` 새 기능 구현 (예: `feat(frontend): add dashboard filter`)
   - `fix:` 버그·오류 수정 (예: `fix(backend): handle empty HWPX section`)
   - `docs:` 문서·README·명세서 수정
   - `chore:` 정리·설정 변경
4. **보안 수칙 (필수):** `.env` 파일, 학원 공용 DB 주소·계정·비밀번호, API 키, 개인정보가 포함된 원본 데이터는 절대 Commit/Push하지 않습니다. (`.gitignore` 유지)

---

자세한 내용은 `backend/API_SPEC.md`, `backend/README.md`, `backend/analysis/감성분석_분류근거_및_감성사전.md`, `backend/analysis/감성분석_100문장_검증리포트.md`를 참고하세요.
