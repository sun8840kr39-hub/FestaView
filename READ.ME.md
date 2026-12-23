# FestaView (페스타뷰)
### 축제 운영문서 · 방문 후기 통합 분석 플랫폼

> **동아 MX School 6회차 핵심 프로젝트** · **얼렁뚝딱 팀**  
> **프로젝트 기간:** 2026. 12. 08. ~ 2026. 12. 23.  
> **팀원:** 이가영 · 신윤주 · 박시윤 · 이종혁 **프로젝트 기간:** `2026. 12. 08. ~ 2026. 12. 23.`

---

### FestaView · 페스타뷰

**방문객의 경험을, 다음 기획의 근거로.**

텍스트 마이닝 기반 축제 기획·운영 지원 웹서비스입니다.

<img width="2172" height="724" alt="메인배너" src="https://github.com/user-attachments/assets/8fc5fb7f-9992-43bf-939d-f744cebf4ce9" />


축제 공식 운영문서(과업지시서 · 공고문 · RFP)와 실제 방문객 다채널 후기(블로그 · 카페 · 네이버 지도 · 카카오맵)를 4대 운영항목(**주차 · 대기 줄 · 먹거리 · 부스**)으로 대조해 **Gap(계획 대비 현장 불만)** 을 도출하고, 차년도 기획 · 입찰 제안서 보완 초안을 자동 생성하는 B2B 웹서비스입니다.

### 기획 배경

[축제 방문 경험과 후기에서 시작된 질문]
<img width="910" height="337" alt="기획배경" src="https://github.com/user-attachments/assets/2c874117-0fa5-4cb5-8536-e9b8d36d651d" />

축제에서 경험한 주차 불편, 긴 대기 줄, 만족스러운 먹거리와 체험은 다양한 후기로 남습니다.<br>
저희 팀은 여기서 질문을 던졌습니다.<br>

**“방문객이 남긴 후기는 다음 축제의 운영에 얼마나 반영되고 있을까?”** <br>

이 질문에서 출발한 FestaView는 흩어진 방문 후기를 운영 항목별로 분석하고,<br>
공식 운영 자료와 대조해 **개선 근거를 AI 기획 보완 초안으로 연결**합니다.


| 실무에서 겪는 어려움 | FestaView의 접근 |
|---|---|
| 여러 채널의 후기를 하나씩 검토해야 함 | 운영 항목과 세부 문제별로 후기 정리 |
| 수치만으로 구체적인 불편을 이해하기 어려움 | 분석 결과와 후기 원문 연결 |
| 운영 계획과 방문 경험을 따로 확인해야 함 | 같은 운영 항목의 문서·후기 대조 |
| 근거를 기획 문서로 옮기는 반복 작업 | 선택 근거와 행사 조건 기반 AI 초안 |
| 팀별 검토 상태와 수정 내역을 추적하기 어려움 | 역할별 접근 제어와 검토·변경 이력 관리 |

---

## 1. 프로젝트 기간

**2026. 12. 08. ~ 2026. 12. 23.**

| 단계 | 주요 작업 |
|---|---|
| 기획·설계 | 문제 정의, 핵심 고객 선정, 요구사항·화면·데이터 모델 설계 |
| 데이터 준비 | 후기 수집·정제, 운영 항목·태그 분류, 감성 규칙 구성 |
| 기능 개발 | 분석 화면, 작업실, AI 초안, 인증·협업 API 구현 |
| 통합·검증 | 화면·API 연결, 오류 수정, 단위 테스트와 시연 확인 |
| 최종 정리 | 산출물·발표 자료·시연 영상 정리 |

---

## 2. 주요 기능

<img width="1983" height="793" alt="주요 기능" src="https://github.com/user-attachments/assets/5b70ef6c-58cf-4249-9b78-0f88f7264642" />

| 영역 | 화면 | 핵심 구현 내용 |
|---|---|---|
| **대시보드 · 축제 분석** | `SCR_01 ~ 03` | • 실제 축제(상주 3종 · 담양 1종) ↔ 가상 데모(4종) 전환 조회<br>• 4대 운영항목 · 12개 세부 태그 · 4개 채널 다중 필터 & 모수 병기 차트<br>• **감성 표현 워드클라우드**(`/terms`) · **JS UTF-16 형광펜 원문 하이라이트**(`highlights`)<br>• **개최일 대조(전·중·후·비시즌·미상) · 시간대/연휴/날씨 이슈**(`/timing`) · **4계절 감성 비교**(`/analytics/seasons`)<br>• 비로그인 후기 10건 제한 게이트 (`guest_limited: true`) |
| **내 축제 작업실 · AI 초안 · Enterprise 협업** | `SCR_04 ~ 05` | • 프로젝트 CRUD(생성 · 이름/단계 수정 · 복제 · 삭제) 및 **프로젝트 전용 문서 격리**(`official_docs.project_id`)<br>• 공식문서 업로드(`PDF · HWPX · TXT` + 직접 입력) → **개인정보(PII) 자동 마스킹** 및 **`finally` 원본 즉시 삭제**<br>• 공식 조항 · 선택 부정 후기 · 행사 조건(`event_conditions.py`) 기반 **실제 AI(`Gemini` / `Claude`, 5xx 3회 자동 재시도) + 기본 템플릿 Fallback** 보완 초안 생성<br>• **계정별 저장 과제(`saved_tasks.py`) · 편집 초안(`project_drafts.py`) · 검토 상태(`작성 중|검토 요청|보완 요청|승인`) 다중 기기 DB 동기화**<br>• **Enterprise 협업 (`collaboration.py`):** 조직·팀원 초대/수락, 역할별 권한(`admin|editor|viewer`), 초안 검토·승인·의견, 변경 이력 및 재생성 전 자동 버전 백업·복원 |
| **인증 · 접근 제어 · 요금제** | `SCR_06 ~ 08` | • **4종 로그인 실검증 완료:** 이메일(`scrypt` 해시 · 서명 Bearer 토큰) + **카카오 · 네이버 · 구글 OAuth 2.0** (`oauth.py`)<br>• 작업실 API 전체 로그인 필수(`401`) + **역할 기반 권한 검사**(`admin|editor|viewer`, 열람자 수정/삭제 `403`, 승인 우회 `409` 차단)<br>• 이용 가이드(`SCR_06`) 및 B2B 요금제(`Free` · `Pro 단건(SINGLE)` · `Pro 정기(RECURRING)` · `Enterprise`, `subscription_mode` 지원) |

### 데이터 확보 · 감성 분석 검증 요약

| 구분 | 대상 / 출처 | 확보 현황 및 주요 결과 |
|---|---|---|
| **실제 후기 (상주 3개 축제)** | 상주곶감 · 상주이야기 · 상주세계모자 (블로그·카페·네이버지도·카카오맵 직접 선별·정제) | 공용 DB 최종 확정 **225문장** (상주곶감 `166`건·부정 `28` [`16.9%`] / 상주이야기 `38`건·부정 `10.5%` / 상주세계모자 `21`건·부정 `28.6%`) |
| **실제 후기 (담양 1개 축제)** | 담양대나무축제 (`FST_REAL_DY_01`, 원본 633건 → 1차 유효 244건 → 정제 230건) | `KNU-5pt-v1.4.2` 최종 확정 **730문장** (긍정 `675` · 부정 `55` / 부정률 **`7.5%`**, 담양 주차 `104`문장 중 부정 `27` [`26.0%`]) |
| **실제 공식문서** | 조달청 나라장터(`g2b.go.kr`) 상주 축제 입찰공고·과업지시서·RFP | 실제 문서 **3건** (`과업지시서.hwpx`, `공고문.pdf`, `제안요청서.pdf`) |
| **가상 데모 데이터** | 한빛 강변 봄꽃축제 외 3개 시나리오 축제 (`FST_DEMO_01~04`) | **360건** (블로그·카페·네이버지도·카카오맵 4채널 분산) + 가상 공식문서 6건 |
| **감성 분석 검증** | 4대 항목별 25문장 층화 검증셋 (`validation_100_sentences.csv`, 100문장) | 이진(긍/부정) 정확도 **`83.9%`**, 부정 탐지 재현율 **`100.0%`** (민원 누락 0건) |

---

## 3. 확정 기술 스택

| 영역 | 사용 기술 |
|---|---|
| **Frontend** | `React + Vite` (`frontend/view_project`, SPA), `HTML5 / CSS3 / JavaScript` (`workspace.html`), `1440px` 반응형 디자인 시스템 |
| **Backend** | `Python 3`, `Flask`, `flask-cors`, `PyMySQL`, `itsdangerous`, `pypdf`, 표준 `zipfile · xml.etree.ElementTree` (HWPX) |
| **Database** | **`MySQL 8.0`** (소문자 **총 19개 정규화 테이블 · 155컬럼**: 기본 10 + Enterprise 협업 6 + 계정별 저장 과제 2 + 편집 초안 1, `utf8mb4` · InnoDB, 학원 공용 DB `01~24 SQL`) |
| **텍스트 마이닝 · 감성분석** | KNU 5단계(`+2 / +1 / 0 / -1 / -2`) 기반 **축제 도메인 감성 사전 `KNU-5pt-v1.4.2` (132개 규칙)**, 부분 문자열 오매칭 방지, 이중부정 반전, 팁·사전안내 중립예외(실제 불만 가드), 일반 문맥 오분류 제거(`23~24번 SQL`), **층화 100문장 검증셋** |
| **AI / OAuth / 보안** | `Gemini API` (`gemini-3.5-flash-lite`, 5xx 3회 자동 재시도) · `Claude API` Structured Outputs + 템플릿 Fallback, Google·Kakao·Naver OAuth 2.0, PII 자동 마스킹 · 업로드 원본 즉시 삭제 · `.env` 분리 |

### 폴더 구조

```text
FestaView/
├── backend/
│   ├── app.py                        # Flask REST API 메인 서버 (인증·조회·작업실 CRUD·HWPX/PII·AI 초안)
│   ├── oauth.py                      # 구글 · 카카오 · 네이버 OAuth 2.0 소셜 로그인 Blueprint
│   ├── analytics.py                  # JS UTF-16 형광펜 · 오매칭 방지 · 워드클라우드 · 개최시기 · 4계절 API
│   ├── collaboration.py              # Enterprise 협업 Blueprint (조직·팀원·역할권한·초안검토·이력·버전복원)
│   ├── gemini_draft.py               # Gemini API 서버 전용 연동 (Structured JSON · 5xx 3회 재시도 · 안전 로깅)
│   ├── saved_tasks.py / project_drafts.py / event_conditions.py  # 계정별 과제·편집초안 DB 동기화 · 행사 조건 검증
│   ├── evidence_selection.py         # 선택 근거 기반 AI 초안 프롬프트 범위 검증 모듈
│   ├── API_SPEC.md                   # 프론트 연동용 전체 REST API 명세서 (v1.7)
│   ├── README.md                     # 백엔드 상세 실행 · 테스트 가이드
│   ├── 01_*.sql ~ 24_*.sql           # MySQL 8.0 총 19테이블·155컬럼 스키마 · 데이터 · 협업/과제/초안 · v1.4.2 정제 SQL
│   ├── setup_db.py / run_hwpx_demo.py / fix_local_sql20.py / check_gemini.py
│   ├── 1_패키지설치_및_DB구축.bat / 2_서버실행.bat / 3_HWPX_업로드_시연.bat
│   ├── analysis/                     # KNU 감성 사전(v1.4.2 132규칙) · 상주/담양 파이프라인 · 100문장 검증셋 · 리포트
│   ├── tests/                        # 단위 테스트 11종 (72개 테스트 전체 통과)
│   └── sample_docs/                  # 나라장터 실제 HWPX 시연 샘플
└── frontend/
    ├── view_project/                 # React + Vite 메인 웹앱 (SCR_01~08)
    └── workspace.html                # 내 축제 작업실 연동 프로토타입 (SCR_04~05)
```

---

## 4. 시스템 아키텍처

<img width="1783" height="711" alt="시스템아키텍처" src="https://github.com/user-attachments/assets/52697930-deed-4779-8703-44103fe73c2a" />

```text
[React + Vite SPA (view_project) / workspace.html]
          │  HTTP/JSON REST API · Multipart FormData · Authorization: Bearer
          ▼
[Python Flask API Server (app.py · oauth.py · analytics.py · collaboration.py · gemini_draft.py · saved_tasks.py · project_drafts.py)]
          ├──▶ [MySQL 8.0 공용 DB]  (정규화 19테이블 · 155컬럼 · 01~24 SQL · 1,315건)
          ├──▶ [KNU 5단계 감성 엔진] (v1.4.2 132규칙 · JS UTF-16 형광펜 · 워드클라우드 · 4계절 분석)
          └──▶ [Gemini / Claude LLM + Fallback · Google/Kakao/Naver OAuth · 나라장터 공식문서]
```

- **4대 보안 원칙:** ① 업로드 원본 파일 `finally: os.remove()` 즉시 삭제 ② 전화번호·이메일·주민번호 자동 마스킹 ③ `.env` 환경변수 분리(`.gitignore`, GitHub 미노출) ④ 작업실 API 토큰 인증(`401`) 및 역할 기반 접근 제어(`admin|editor|viewer`, `403`/`409`)

---

## 5. 유스케이스

**비회원·Free 회원·Pro 단건·Pro 정기·Enterprise 회원**의 이용 범위를 구분했습니다.

유료 회원도 로그인 회원의 공통 분석 기능을 이용할 수 있습니다.

<img width="1625" height="610" alt="유스케이스" src="https://github.com/user-attachments/assets/ba5725cb-6369-4b86-a857-d7a8ee659137" />

---

## 6. 서비스 흐름도

축제 분석에서 후기 근거 확인, 운영 자료 대조, 초안 작성까지 이어지는 실제 이용 흐름입니다.

<img width="1774" height="887" alt="서비스흐름" src="https://github.com/user-attachments/assets/928511bc-7162-4764-90eb-fd0daff7af93" />

---

## 7. ER 다이어그램

축제·방문후기, 프로젝트·운영 문서·개선과제, 계정별 저장, 조직 협업 데이터를 **19개 테이블**로 관리합니다.

<img width="1536" height="1024" alt="ER 다이어그램" src="https://github.com/user-attachments/assets/a02537d2-e18b-4644-9e79-ee9ea01d9bce" />

### 주요 설계 포인트

- **문서 범위 분리:** `official_docs.project_id`가 NULL이면 축제 공용 문서, 값이 있으면 프로젝트 전용 문서입니다.
- **계정별 저장:** 담은 과제는 `user_id + task_hash` 복합키로 저장합니다.
- **초안 저장 단위 분리:** 개별 과제의 AI 초안과 전체 편집 문서인 `project_draft_documents`를 구분합니다.
- **덮어쓰기 방지:** 프로젝트 초안의 `revision`을 비교해 오래된 저장 요청을 거절합니다.
- **협업 이력 관리:** 조직·프로젝트 참여자와 검토 의견·버전·변경 이력을 연결합니다.

---

## 8. 화면 구성

홈·축제 분석·내 축제 작업실·팀 작업공간을 중심으로 구성했습니다.
플랜과 역할에 따라 분석, AI 초안 작성, 팀 협업 기능을 이용할 수 있습니다.

<img width="1683" height="935" alt="메뉴 구성" src="https://github.com/user-attachments/assets/8f02fb5e-a058-4399-8590-694498677634" />

### 서비스 시연 영상

축제 후기 분석부터 운영 자료 대조, AI 초안 작성과 팀 협업까지
실제 서비스의 주요 이용 과정을 소개합니다.



https://github.com/user-attachments/assets/677dd47d-3524-4ca7-9617-dd44d83802b2



---

## 9. 팀원 소개 및 협업 규칙

<table width="100%">
  <tr>
    <th width="25%" align="center">이가영</th>
    <th width="25%" align="center">신윤주</th>
    <th width="25%" align="center">박시윤</th>
    <th width="25%" align="center">이종혁</th>
  </tr>
  <tr>
    <td align="center" valign="middle">
      <img src="https://github.com/user-attachments/assets/5d3db320-13e8-4bc9-ada0-cbfac2626b50" height="150" alt="이가영 캐릭터">
    </td>
    <td align="center" valign="middle">
      <img src="https://github.com/user-attachments/assets/29a488f1-5837-49c6-8e77-3b5580136a94" height="150" alt="신윤주 캐릭터">
    </td>
    <td align="center" valign="middle">
      <img src="https://github.com/user-attachments/assets/28a123de-ab74-4cd3-be73-3a52f11fbd4e" height="150" alt="박시윤 캐릭터">
    </td>
    <td align="center" valign="middle">
      <img src="https://github.com/user-attachments/assets/6f2add94-f9f3-45b3-9aaf-c129ffb0125d" height="150" alt="이종혁 캐릭터">
    </td>
  </tr>
  <tr>
    <td align="center"><b>팀장 · PM / Frontend</b></td>
    <td align="center"><b>Frontend</b></td>
    <td align="center"><b>Backend · DB</b></td>
    <td align="center"><b>Backend · 텍스트 마이닝</b></td>
  </tr>
  <tr>
    <td align="center" valign="top">
      프론트엔드 총괄<br>
      서비스 기획 · UI/UX 설계<br>
      홈·축제 분석 화면 구현<br>
      인증·요금제·계정 UI 구현<br>
      발표 PPT 제작
    </td>
    <td align="center" valign="top">
      프론트엔드 개발<br>
      UI/UX 설계<br>
      작업실 3단계 화면 구현<br>
      (자료 등록·문서 대조·초안 편집)<br>
      팀 협업 UI 구현
    </td>
    <td align="center" valign="top">
      데이터 수집 · 전처리 · 백엔드<br>
      MySQL DB 설계/연동(<code>01~20 SQL</code>)<br>
      작업실 권한 연결<br>
      <code>analysis_runs</code><br>
      카카오 OAuth 검증
    </td>
    <td align="center" valign="top">
      텍스트 마이닝<br>
      KNU 감성분석<br>
      (<code>v1.4.2</code> 132규칙 · 100문장 검증 · 상주/담양)<br>
      백엔드(<code>oauth.py</code> · <code>analytics.py</code> · <code>collaboration.py</code> · HWPX/보안)<br>
      문서
    </td>
  </tr>
  <tr>
    <td align="center"><a href="https://github.com/sun8840kr39-hub">GitHub</a></td>
    <td align="center"><a href="https://github.com/shinyj688-wq">GitHub</a></td>
    <td align="center"><a href="https://github.com/medais2187-ship-it">GitHub</a></td>
    <td align="center"><a href="https://github.com/jonghyuk-dev">GitHub</a></td>
  </tr>
</table>

- **Git 협업 규칙:** 작업 전 `git pull origin main`, 프론트(`frontend/`)와 백엔드(`backend/`)·기능별 Blueprint 모듈 분리로 충돌 최소화, 커밋 컨벤션(`feat:` / `fix:` / `docs:` / `chore:`) 준수
- **보안 수칙:** `.env` 파일(DB 접속 정보 · 비밀번호 · API/OAuth 키) 및 개인정보 포함 원본 데이터는 절대 GitHub에 업로드하지 않습니다.

> 상세 API 문서는 [backend/API_SPEC.md](./backend/API_SPEC.md)(v1.7), 백엔드 상세 가이드는 [backend/README.md](./backend/README.md)를 참고하세요.

---

## 10. 핵심 트러블슈팅 요약

| 문제 상황 | 원인 | 해결 및 검증 결과 |
|---|---|---|
| **카카오 소셜 로그인 `KOE205` 오류** | 비즈앱 전환 전 앱에서 `account_email` 동의항목 요청 | `oauth.py` 카카오 `scope`를 `profile_nickname`으로 조정 + 이메일 미제공 시 결정적 ID(`kakao_<id>@oauth.festaview.local`) 매핑 → 실로그인(`USER_0007`) 성공 |
| **감성분석 부분 문자열·동음이의어 오매칭** | `시간대별로`(`별로`), `정체성·행정체계`(`정체`), `곶감도 사고`(`사고`), `입장료가 없어요`(`없어`) 등이 부정으로 오분류 | 문맥·음절 경계 기반 오매칭 차단 필터(`analytics.py`) 적용 → 단위 테스트 검증 통과 |
| **형광펜 원문 위치(Python↔JS) 불일치** | 이모지(`🍜` 등) 포함 문장에서 Python 문자 인덱스와 JS UTF-16 `slice` 위치 차이 발생 | `len(text[:idx].encode('utf-16-le')) // 2` UTF-16 변환 적용 → 이모지 포함 문장 100% 일치 확인 |
| **타 프로젝트 전용 문서 대조 혼입** | `official_docs`가 `festival_id`로만 조회되어 동일 축제의 타 프로젝트 문서 노출 가능 | `10번 SQL`로 `official_docs.project_id` 추가 (`NULL`=공용, 값=전용 격리) + `401/403` 소유권 차단 |
| **담양 사전안내·팁 문장 오분류 및 날짜 누락** | 초기 파일럿 부정 148건만 존재했고, 확장 후에도 `"꿀팁·오전 방문 추천"`·`"사고(구매)"`·일반 문맥 등이 부정 근거에 혼입됨 | `12·13·17·19·23·24번 SQL`로 전체 분석 확장, 태그 보완 및 날짜 누락 정정, `KNU-5pt-v1.4.2` 팁·사전안내·일반 문맥 오분류 51건 정리 → **담양 730문장(부정 7.5%) · 상주 225문장 · 전체 1,315건 최종 확정** |
| **한 문단 운영 자료가 하나의 항목으로 분류되는 오류** | 줄바꿈만으로 문서를 분할하여, 한 문단에 포함된 주차·대기 줄·먹거리 등 여러 운영 조항을 하나의 분류 단위로 처리 | `app.py`의 `_split_segments()`에서 번호 항목·문장 종결 기준으로 먼저 분할한 뒤 항목별 분류 적용 → 번호·문장 분할 확인 및 회귀 테스트 4개 통과 |

---

## 11. 빠른 실행 및 테스트 (Windows)

### ① 백엔드 실행 (`http://127.0.0.1:5000`)
1. `git pull origin main`
2. `backend/.env.example`을 복사해 `backend/.env` 생성 → **팀 내부에 공유된 학원 공용 DB 접속 정보**와 `SECRET_KEY` 입력 *(OAuth/Claude 키는 선택)*
3. `backend/` 폴더에서 실행:
   ```bat
   pip install -r requirements.txt
   python app.py
   ```
   > ⚠️ 학원 공용 DB에는 `01~24 SQL`이 반영되어 있습니다. 공용 DB 연결 상태에서는 `1_패키지설치_및_DB구축.bat` 및 `01_create_tables.sql`을 실행하지 마세요.

### ② 프론트엔드 실행 (`http://127.0.0.1:5173`)
```bat
cd frontend\view_project
npm install
npm run dev
```

### ③ 백엔드 자동 단위 테스트 (`72 / 72` 통과)
```bat
cd backend
python -m unittest discover -s tests -v
```

---
