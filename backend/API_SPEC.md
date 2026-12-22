# 얼렁뚝딱 FestaView API 명세서 (v1.7 · 2026-12-22)

- Base URL (로컬): `http://127.0.0.1:5000`
- 응답 형식: JSON (UTF-8). 모든 응답에 `ok`(true/false)가 들어 있습니다.
- CORS: `/api/*` 전체 허용입니다(개발용). 배포할 때는 `.env`의 `CORS_ORIGINS`에 프론트 주소를 넣어 주세요.
- **인증 · 역할 기반 접근 권한 (v1.6 적용 완료)**:
  - `POST /api/auth/signup` · `POST /api/auth/login` · 소셜 로그인 OAuth로 발급받은 토큰을 `Authorization: Bearer <token>` 헤더로 보냅니다.
  - **작업실 API 전체(`/api/projects*`)는 로그인 토큰 필수(`401`) + 역할 기반 접근 제어(`admin`·`editor`·`viewer`, 소유자는 항상 `admin`, 비참여자 `403`, 열람자 수정/삭제 `403`)**입니다.
  - 후기 조회(`/api/reviews`, `/api/festivals/{festival_id}/reviews`)는 **비로그인 시 10건 제한(`guest_limited: true`)**, 로그인 토큰 포함 시 전체 페이징(`limit` 최대 100)이 해제됩니다.
- **문서 저장 범위 격리 (v1.3 적용 완료)**:
  - `POST /api/projects/{project_id}/docs`로 등록한 문서는 `official_docs.project_id`에 연결되어 **해당 프로젝트 전용**으로만 대조·초안 생성에 쓰입니다(타 프로젝트 노출 차단). 나라장터 등 `project_id IS NULL` 문서만 축제 공용으로 공유됩니다.
- **작업 저장 · 검토 상태 · 버전 복원 (v1.6 적용 완료)**:
  - `GET /api/projects/{project_id}/actions` · `PATCH /api/projects/{project_id}/actions/{action_id}`로 초안 편집본(`edited_draft`), 초안 포함 여부(`include_in_draft`)를 DB에 저장·복원합니다.
  - 검토 상태(`review_status`)는 **`작성 중` · `검토 요청` · `보완 요청` · `승인`** 4단계이며, 상태 전환·승인은 `PATCH .../review-status` 전용 API로 처리합니다(기존 PATCH로 승인 우회 시 `409`). 재생성 직전 초안은 `action_versions`에 자동 보관됩니다.
- **소셜 로그인 OAuth 2.0 & 분석 화면(형광펜·워드클라우드·개최시기·계절) API (v1.5 적용 완료)**:
  - 구글·카카오·네이버 소셜 로그인(`backend/oauth.py`): `GET /api/auth/oauth/providers`, `/<provider>/login`, `/<provider>/callback` (4종 로그인 풀스택 실검증 완료)
  - 워드클라우드·형광펜(`backend/analytics.py`, `KNU-5pt-v1.4.2` 132개 규칙): `GET /api/festivals/{festival_id}/terms`, `GET /api/festivals/{festival_id}/terms/reviews`, `POST /api/analytics/highlights` (JS UTF-16 `start/end` 기준, 오매칭 차단)
  - 개최일 대조·시기·계절 분석(`backend/analytics.py`): `GET /api/festivals/{festival_id}/timing` (개최 전/기간 중/종료 직후/비시즌/날짜 미상 대조 + 연·월 추이 + 주말·시간대·날씨 이슈), `GET /api/analytics/seasons` (봄·여름·가을·겨울 4계절 감성 비교)
- **Enterprise 작업실 협업 Blueprint & Pro 단건/정기 구분 (v1.6 적용 완료)**:
  - 조직·팀원 초대/수락/제거, 프로젝트 참여 권한, 초안 검토·의견, 변경 이력·버전 복원 총 16개 엔드포인트(`backend/collaboration.py`) + 로그인/`/api/auth/me` 응답 `user.subscription_mode` (`SINGLE` | `RECURRING` | `null`)
- **실제 Gemini AI 연동 · 계정별 과제/편집 초안 다중 기기 DB 동기화 (v1.7 적용 완료)**:
  - `gemini_draft.py` (`LLM_PROVIDER=gemini`, `gemini-3.5-flash-lite`): 행사 조건(`event_conditions`) 반영 Structured JSON 생성, `500/502/503/504` 일시 오류 최대 3회 자동 재시도 및 API 키·응답 원문 비노출 안전 로깅 적용
  - `saved_tasks.py` (`21번 SQL`, `/api/saved-tasks`) & `project_drafts.py` (`22번 SQL`): 계정별 분석/시기 과제 및 프로젝트 편집 초안의 다중 기기 DB 동기화
- 업데이트: `2026-12-22` (`01~24 SQL` 총 19테이블·155컬럼 · 8개 축제 `1,315`건 · 실제 `955`건 · 단위 테스트 `72/72` 통과)

## 엔드포인트 한눈에 보기
| No | Method | URL | 권한 | 화면 | 설명 |
|---|---|---|---|---|---|
| 1 | GET | `/api/festivals` | 공개 | SCR_01 홈 | 축제 목록 + 유효 후기 수 + 공용 공식문서 수 |
| 2 | GET | `/api/festivals/{festival_id}/summary` | 공개 | SCR_02~03 | 전체 및 4대 항목별 긍정/부정 건수·비율 |
| 3 | GET | `/api/festivals/{festival_id}/reviews` | 공개(비로그인 10건 제한) | SCR_02~03 | 후기 목록(항목·감성·채널 필터) |
| 4 | GET | `/api/projects` | Bearer(로그인) | SCR_04 작업실 | 내 프로젝트 + 참여 중인 프로젝트 목록 조회(`my_role` 포함) |
| 5 | POST | `/api/projects` | Bearer(로그인) | SCR_04 | 새 프로젝트 생성 |
| 6 | GET / PATCH / DELETE | `/api/projects/{project_id}` | Bearer(역할별) | SCR_04 ⋮ | 프로젝트 상세(`my_role`·`permissions`) · 수정(`editor`) · 삭제(`admin`) |
| 7 | POST | `/api/projects/{project_id}/duplicate` | Bearer(`editor`) | SCR_04 ⋮ | 프로젝트 복제(전용 문서·개선과제 포함) |
| 8 | GET / POST | `/api/projects/{project_id}/docs` | Bearer(`viewer`/`editor`) | SCR_05 탭1 | 공식문서 목록 조회 · 등록(PDF/HWPX/TXT 업로드·직접 입력, PII 마스킹, 원본 즉시 삭제) |
| 9 | GET | `/api/projects/{project_id}/compare` | Bearer(`viewer`) | SCR_05 탭2 | 4대 항목별 공식 조항(프로젝트 전용+공용만)과 실제 후기 대조 |
| 10 | GET | `/api/projects/{project_id}/actions` | Bearer(`viewer`) | SCR_05 탭3 | 프로젝트 과제·초안·편집본·검토 상태 전체 조회(재접속 복원) |
| 11 | PATCH / DELETE | `/api/projects/{project_id}/actions/{action_id}` | Bearer(`editor`) | SCR_05 탭3 | 초안 편집본(`edited_draft`)·초안 포함(`include_in_draft`) 저장(`작성 중`만 허용) / 과제 삭제 |
| 12 | POST | `/api/projects/{project_id}/actions/generate` | Bearer(`editor`) | SCR_05 탭3 | 선택 근거 기반 AI 보완 초안 생성·재생성(재생성 전 자동 버전 보관) |
| 13 | POST | `/api/auth/signup` | 공개 | SCR_07 | 이메일 회원가입(FR-AD-001~003) |
| 14 | POST | `/api/auth/login` | 공개 | SCR_07 | 로그인, Bearer 토큰 발급(FR-AD-004~005) |
| 15 | GET | `/api/auth/me` | Bearer | 공통 | 토큰으로 내 정보 확인 |
| 16 | GET | `/api/auth/oauth/providers` | 공개 | SCR_07 | 구글·카카오·네이버 소셜 로그인 활성화 현황 및 콜백 URL |
| 17 | GET | `/api/auth/oauth/{provider}/login` | 공개 | SCR_07 | 소셜 로그인 시작 (`google`·`kakao`·`naver`, `?mode=json` 지원) |
| 18 | GET | `/api/auth/oauth/{provider}/callback` | 공개 | SCR_07 | OAuth 콜백 처리 → 자동 가입/로그인 → Bearer 토큰 발급(`#token=`) |
| 19 | GET | `/api/festivals/{festival_id}/terms` | 공개 | SCR_02 | 워드클라우드용 감성 표현별 집계(문장 수·이중부정 분리·`review_ids`) |
| 20 | GET | `/api/festivals/{festival_id}/terms/reviews` | 공개(비로그인 10건 제한) | SCR_02~03 | 워드클라우드 표현 클릭 시 해당 후기 + JS UTF-16 `highlights` 반환 |
| 21 | POST | `/api/analytics/highlights` | 공개 | 공통 | 임의 문장/배치의 JS UTF-16 형광펜 위치(`highlights`) 계산 헬퍼 |
| 22 | GET | `/api/festivals/{festival_id}/timing` | 공개 | SCR_02 | 개최일 대조(전/중/후/비시즌/미상) · 연/월 추이 · 시간대/연휴/날씨 이슈 분석 |
| 23 | GET | `/api/analytics/seasons` | 공개 | SCR_02 | 전체 축제 통합 봄·여름·가을·겨울 4계절 감성·항목 비교 (`?basis=post_date\|event`) |
| 24 | POST / GET | `/api/orgs` | Bearer(로그인) | Enterprise 협업 | 조직 생성 · 내 소속/초대 조직 목록 조회 |
| 25 | GET | `/api/orgs/{org_id}/members` | Bearer(조직원) | Enterprise 협업 | 조직 팀원·초대 목록 조회 |
| 26 | POST | `/api/orgs/{org_id}/invitations` | Bearer(`admin`) | Enterprise 협업 | 조직에 팀원 이메일 초대 |
| 27 | POST | `/api/orgs/invitations/{invite_id}/accept` | Bearer(초대 대상) | Enterprise 협업 | 조직 초대 수락 |
| 28 | DELETE | `/api/orgs/{org_id}/members/{user_id}` | Bearer(`admin`) | Enterprise 협업 | 조직 팀원 제거 |
| 29 | GET | `/api/projects/{project_id}/members` | Bearer(`viewer`) | Enterprise 협업 | 프로젝트 참여자·역할 목록 및 `my_role` 조회 |
| 30 | PUT / DELETE | `/api/projects/{project_id}/members/{user_id}` | Bearer(`admin`) | Enterprise 협업 | 프로젝트 참여자 추가·역할 수정 / 참여자 제거 |
| 31 | PATCH | `/api/projects/{project_id}/actions/{action_id}/review-status` | Bearer(`editor`/`admin`) | Enterprise 협업 | 초안 검토 상태 전환(`승인`은 `admin` 전용, 요청자·승인자·시각 기록) |
| 32 | GET / POST | `/api/projects/{project_id}/actions/{action_id}/comments` | Bearer(`viewer`/`editor`) | Enterprise 협업 | 초안 검토 의견 조회 / 등록 |
| 33 | GET | `/api/projects/{project_id}/history` | Bearer(`viewer`) | Enterprise 협업 | 프로젝트 변경 이력 조회 |
| 34 | GET / POST | `/api/projects/{project_id}/actions/{action_id}/versions` | Bearer(`viewer`/`editor`) | Enterprise 협업 | 초안 버전 목록 조회 / 수동 백업 스냅샷 생성 |
| 35 | POST | `/api/projects/{project_id}/actions/{action_id}/versions/{version_id}/restore` | Bearer(`editor`) | Enterprise 협업 | 선택한 이전 초안 버전으로 복원(복원 전 자동 백업) |
| 36 | GET / PUT / DELETE | `/api/saved-tasks` | Bearer(로그인) | 분석·작업실 | 계정별 저장 과제(분석/시기) 다중 기기 DB 조회·저장·삭제 (`21번 SQL`) |
| 37 | POST | `/api/saved-tasks/import` | Bearer(로그인) | 분석·작업실 | 브라우저 레거시 계정 과제의 1회성 멱등 이관 |
| - | GET | `/api/health` | 공개 | - | DB 연결 확인 + 테이블별 건수 |

**공통 오류 응답**
```json
{ "ok": false, "error": "본인의 프로젝트만 접근할 수 있습니다" }
```
| 코드 | 상황 |
|---|---|
| 400 | 파라미터나 본문 값이 잘못됨 |
| 401 | 로그인 실패, 토큰 없음·만료·위조 |
| 403 | 다른 사용자의 프로젝트·문서·초안에 접근 시도 |
| 404 | 없는 축제, 프로젝트, 회원, 개선과제이거나 없는 URL |
| 409 | 이미 가입된 이메일, 또는 기존 PATCH로 `review_status` 검토·승인 우회 시도 |
| 413 | 업로드 파일이 10MB를 넘음 |
| 422 | PDF/HWPX 텍스트 추출 실패, 선택 근거 범위 오류, 또는 초안을 만들 자료가 없음 |
| 500 | DB 연결 오류 등. `detail`에 원인이 들어 있습니다. |

**코드값**
- category_id: `CAT_PARKING`(주차), `CAT_WAIT`(대기 줄), `CAT_FOOD`(먹거리), `CAT_BOOTH`(부스)
- sentiment: `긍정`, `부정`
- source(채널): `네이버 블로그`, `네이버 카페`, `네이버 지도`, `카카오맵`
- stage: `등록`, `대조`, `초안`
- review_status: `작성 중`, `검토 요청`, `보완 요청`, `승인` (20번 SQL로 옛 값 `검토전→작성 중`, `검토중→검토 요청`, `확정→승인` 변환)
- plan_type: `FREE`, `PRO`, `ENTERPRISE` (Pro 이용 방식은 `subscription_mode`: `SINGLE` 행사 단건 / `RECURRING` 정기)
- festival_id: 가상 `FST_DEMO_01~04`, 실제(상주) `FST_REAL_01~03`, 실제(담양) `FST_REAL_DY_01`

---

## 1. GET /api/festivals
전체 축제 목록입니다. 대표 시연 축제가 맨 앞에 옵니다. 후기 수와 문서 수는 DB에서 실시간으로 셉니다.

| 파라미터 | 위치 | 필수 | 설명 |
|---|---|---|---|
| type | query | X | `demo`는 가상 축제만, `real`은 실제 축제만 |

```json
{
  "ok": true, "count": 8,
  "data": [
    { "festival_id": "FST_DEMO_01", "name": "한빛 강변 봄꽃축제", "data_type": "가상",
      "category": "자연/봄꽃", "region": "가상시 한빛구", "organizer": "한빛문화관광재단",
      "years_covered": "2024~2026", "analysis_period": "2024.05 ~ 2026.05",
      "is_primary_demo": true, "valid_review_count": 240, "official_doc_count": 3 },
    { "festival_id": "FST_REAL_01", "name": "상주곶감축제", "data_type": "실제",
      "category": "특산물", "region": "경북 상주시", "organizer": "상주시",
      "years_covered": "2024~2026", "analysis_period": "2024.12 ~ 2026.12",
      "is_primary_demo": false, "valid_review_count": 166, "official_doc_count": 3 }
  ]
}
```

## 2. GET /api/festivals/{festival_id}/summary
축제 하나의 전체 및 4대 항목별 긍정/부정 건수와 비율(%)입니다. 후기가 없는 항목도 0건으로 포함됩니다.

```json
{
  "ok": true,
  "festival": { "festival_id": "FST_REAL_01", "name": "상주곶감축제", "region": "경북 상주시" },
  "overall": { "total": 166, "positive": 138, "negative": 28, "positive_pct": 83.1, "negative_pct": 16.9 },
  "categories": [
    { "category_id": "CAT_PARKING", "category_name": "주차", "total": 13, "positive": 8, "negative": 5, "positive_pct": 61.5, "negative_pct": 38.5 },
    { "category_id": "CAT_WAIT", "category_name": "대기 줄", "total": 24, "positive": 17, "negative": 7, "positive_pct": 70.8, "negative_pct": 29.2 }
  ]
}
```

## 3. GET /api/festivals/{festival_id}/reviews
| 파라미터 | 위치 | 필수 | 기본값 | 설명 |
|---|---|---|---|---|
| category_id | query | X | | 운영항목 |
| sentiment | query | X | | `긍정` 또는 `부정`. 다른 값을 넣으면 400 |
| source | query | X | | 채널 |
| limit | query | X | 20 | 1~100 |
| offset | query | X | 0 | 건너뛸 건수(페이지 = offset / limit) |

```json
{
  "ok": true,
  "festival": { "festival_id": "FST_REAL_01", "name": "상주곶감축제", "region": "경북 상주시" },
  "filters": { "category_id": "CAT_FOOD", "sentiment": "부정", "source": null },
  "available_sources": ["네이버 블로그", "네이버 지도", "카카오맵"],
  "total": 41, "limit": 1, "offset": 0,
  "data": [
    { "review_id": "REV_SJ_0074", "category_id": "CAT_FOOD", "category_name": "먹거리",
      "tag_id": null, "tag_name": null, "sentiment": "부정", "source": "네이버 블로그",
      "content": "윤효손은 곶감이 예전에는 진주의 산물이었는데 ...", "created_at": "2026-12-06" }
  ]
}
```
- `tag_id`가 null이면 세부태그 미분류 문장입니다.
- `available_sources`는 채널 필터 드롭다운에 쓰면 됩니다.

## 4. GET /api/projects
| 파라미터 | 위치 | 필수 | 설명 |
|---|---|---|---|
| user_id | query | X | 내 프로젝트만 조회(예: USER_0001). 없으면 전체 |

```json
{
  "ok": true, "count": 1,
  "data": [
    { "project_id": "PRJ_001", "user_id": "USER_0001", "festival_id": "FST_DEMO_01",
      "festival_name": "한빛 강변 봄꽃축제", "title": "2027 한빛 강변 봄꽃축제 운영 보완안",
      "stage": "초안", "doc_count": 3, "action_count": 4, "updated_at": "2026-12-02 00:00:00" }
  ]
}
```
정렬은 수정일시 최신순입니다.

## 5. POST /api/projects
Content-Type: `application/json`
| 필드 | 필수 | 설명 |
|---|---|---|
| user_id | O | 회원 ID (users에 있어야 함) |
| festival_id | O | 대상 축제 ID |
| title | O | 프로젝트명(200자 이하) |

요청
```json
{ "user_id": "USER_0001", "festival_id": "FST_REAL_01", "title": "2027 상주곶감축제 운영 보완안" }
```
응답 `201 Created`
```json
{ "ok": true,
  "data": { "project_id": "PRJ_004", "user_id": "USER_0001", "festival_id": "FST_REAL_01",
            "title": "2027 상주곶감축제 운영 보완안", "stage": "등록", "doc_count": 0,
            "updated_at": "2026-12-09 00:26:41" } }
```
project_id는 서버가 `PRJ_` 다음 번호로 자동 생성합니다.

## 6. POST /api/projects/{project_id}/docs
공식문서를 등록합니다. 아래 두 방식 중 하나로 보내면 됩니다.

### (A) 파일 업로드: `multipart/form-data`
| 필드 | 필수 | 설명 |
|---|---|---|
| file | O | `.pdf` 또는 `.txt` (10MB 이하). TXT는 UTF-8과 CP949(메모장 ANSI)를 모두 읽습니다. |
| title | X | 문서 제목. 없으면 파일명을 씁니다. |
| year | X | 문서 연도 |

처리 순서
1. 임시 파일로 저장합니다.
2. 텍스트만 추출합니다.
3. 원본은 즉시 `os.remove`로 삭제합니다. 응답의 `original_file_deleted: true`가 삭제 완료 표시입니다.
4. 추출한 텍스트를 줄 단위로 4대 항목에 자동 분류해, 항목별로 official_docs에 1행씩 저장합니다.

프론트 예시(fetch)
```js
const fd = new FormData();
fd.append("file", fileInput.files[0]);
fd.append("year", "2026");
const res = await fetch(`${BASE}/api/projects/PRJ_004/docs`, { method: "POST", body: fd });
```

### (B) 운영 정보 직접 입력: `application/json`
항목을 직접 지정하는 방식입니다(권장).
```json
{ "title": "2027 상주곶감축제 운영 정보(직접입력)", "year": 2027,
  "items": [
    { "category_id": "CAT_WAIT", "clause_summary": "곶감마켓 입구 대기줄 구획선 설치, 안내요원 6명 배치", "page_ref": "직접입력" }
  ] }
```
자유 텍스트로 보내면 업로드와 같은 방식으로 자동 분류합니다.
```json
{ "title": "운영 메모", "text": "주차장 3개소 운영 및 셔틀 30분 간격\n푸드트럭 10대 운영, 가격 정찰제" }
```

응답 `201 Created` (업로드 예시)
```json
{
  "ok": true, "project_id": "PRJ_004", "festival_id": "FST_REAL_01",
  "title": "2026_운영계획서.pdf", "source_type": "upload_pdf",
  "original_file_deleted": true, "saved_count": 4,
  "docs": [
    { "doc_id": "DOC_007", "category_id": "CAT_PARKING", "page_ref": null,
      "clause_summary": "2. 주차 및 교통 운영 계획 (CAT_PARKING)\n본 행사장 제1주차장(500면) 및 외곽 임시주차장 2개소(총 1,200면) 운영\n..." },
    { "doc_id": "DOC_008", "category_id": "CAT_WAIT", "page_ref": null,
      "clause_summary": "3. 체험 부스 및 대기 동선 관리 (CAT_WAIT / CAT_BOOTH)\n주요 체험존 대기줄 구획선 설치 및 현장 안내 스태프 12명 배치" }
  ]
}
```
- `source_type`: `upload_pdf`, `upload_txt`, `direct_input` 중 하나입니다.
- 직접 입력일 때 `original_file_deleted`는 null입니다.
- 응답의 `clause_summary`는 앞 200자만 보여 줍니다. DB에는 항목당 최대 4,000자까지 저장됩니다.
- 등록이 끝나면 프로젝트의 `doc_count`가 1 늘어납니다.

자동 분류 규칙
- 줄에 `CAT_` 코드가 있으면 그 항목으로 분류합니다.
- 번호 제목 줄(`3. ... (CAT_WAIT / CAT_BOOTH)`)의 코드는 다음 제목이 나올 때까지 아래 줄의 후보가 됩니다.
- 그 밖의 줄은 키워드 점수가 가장 높은 항목으로 분류합니다. 항목 대표어(주차, 대기, 먹거리, 부스 등)는 2점, tags 키워드는 1점입니다.
- 어느 항목에도 맞지 않는 줄은 버립니다. 문서 전체가 하나도 맞지 않으면 category_id를 NULL로 1행 저장합니다.

## 7. GET /api/projects/{project_id}/compare
프로젝트 대상 축제의 공식문서 조항과 실제 후기를 4대 항목별로 나란히 돌려줍니다.

| 파라미터 | 위치 | 필수 | 기본값 | 설명 |
|---|---|---|---|---|
| sample | query | X | 5 | 항목별로 보여 줄 후기 수(0~20). 부정과 태그 있는 후기, 최신순 우선 |
| sentiment | query | X | | 예시 후기를 `긍정` 또는 `부정`으로 제한 |

```json
{
  "ok": true,
  "project": { "project_id": "PRJ_001", "title": "2027 한빛 강변 봄꽃축제 운영 보완안", "stage": "초안",
               "festival_id": "FST_DEMO_01", "festival_name": "한빛 강변 봄꽃축제" },
  "categories": [
    {
      "category_id": "CAT_PARKING", "category_name": "주차",
      "official_clauses": [
        { "doc_id": "DOC_001", "year": 2026, "title": "2026 한빛 강변 봄꽃축제 기본운영계획서.pdf",
          "category_id": "CAT_PARKING", "page_ref": "p.14",
          "clause_summary": "주말 방문객 증가에 대비해 외곽 임시주차장 2개소 운영 및 20분 간격 무료 셔틀버스 배차" }
      ],
      "review_stats": { "total": 86, "positive": 12, "negative": 74, "positive_pct": 14.0, "negative_pct": 86.0 },
      "top_negative_tags": [
        { "tag_id": "TAG_PARK_JAM", "tag_name": "혼잡", "count": 40 },
        { "tag_id": "TAG_PARK_SPACE", "tag_name": "공간 부족", "count": 24 }
      ],
      "reviews": [
        { "review_id": "REV_0114", "sentiment": "부정", "tag_id": "TAG_PARK_SPACE", "tag_name": "공간 부족",
          "source": "네이버 블로그", "created_at": "2026-05-25",
          "content": "실시간 만차 안내가 없어서 입구까지 들어갔다가 다시 회차하는 차량이 너무 많았습니다." }
      ],
      "has_gap": false
    }
  ],
  "unclassified_docs": []
}
```
- `categories`는 항상 4개(주차, 대기 줄, 먹거리, 부스) 순서로 옵니다.
- `has_gap: true`는 부정 후기가 긍정보다 많은데 그 항목의 공식 조항이 없다는 뜻입니다. 보완이 필요한 항목으로 강조하면 됩니다.
- `unclassified_docs`는 항목을 정하지 못한 문서(category_id NULL)입니다.

---

## 8. POST /api/auth/signup
Content-Type: `application/json`
| 필드 | 필수 | 설명 |
|---|---|---|
| email | O | 이메일. 소문자로 저장하며 중복이면 409 |
| password | O | 8자 이상. `werkzeug.security.generate_password_hash`(scrypt)로 해시해서 `users.password_hash`에 저장합니다. 평문은 저장하지 않아요. |
| name | O | 이름 |
| org_name / org_type | X | 소속 기관명·유형 |

요청
```json
{ "email": "siyun.test@example.com", "password": "pass1234!", "name": "박시윤", "org_name": "얼렁뚝딱" }
```
응답 `201 Created` (가입과 동시에 로그인 토큰 발급)
```json
{ "ok": true,
  "user": { "user_id": "USER_0005", "email": "siyun.test@example.com", "name": "박시윤",
            "org_name": "얼렁뚝딱", "org_type": null, "plan_type": "FREE", "subscription_mode": null,
            "auth_provider": "EMAIL", "created_at": "2026-12-09 00:38:32" },
  "token": "eyJ1c2VyX2lkIjoiVVNFUl8wMDA1In0.axijCA.9us4b...", "expires_in": 86400 }
```
| 오류 | 메시지 |
|---|---|
| 400 | `email, password, name은 필수입니다` / `이메일 형식이 올바르지 않습니다` / `비밀번호는 8자 이상이어야 합니다` |
| 409 | `이미 가입된 이메일입니다` |

## 9. POST /api/auth/login
요청
```json
{ "email": "siyun.test@example.com", "password": "pass1234!" }
```
응답 `200` — 회원가입 응답과 같은 형식(`user`, `token`, `expires_in`초)입니다. `password_hash`는 어떤 응답에도 넣지 않습니다.

| 오류 | 메시지 |
|---|---|
| 401 | `이메일 또는 비밀번호가 올바르지 않습니다` (어느 쪽이 틀렸는지 알려주지 않음) |
| 401 | `NAVER 간편가입 계정입니다. NAVER 로그인을 이용해 주세요` / `비밀번호가 없는 데모 계정입니다` |

**토큰 사용법 (프론트)**
```js
const { token } = await (await fetch(`${BASE}/api/auth/login`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email, password }) })).json();
localStorage.setItem("token", token);
// 이후 요청
fetch(`${BASE}/api/auth/me`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
```
- 토큰은 서버의 `SECRET_KEY`로 서명한 값입니다(itsdangerous). 유효기간은 기본 24시간(`TOKEN_MAX_AGE_HOURS`)이에요.
- 로그아웃은 프론트에서 저장한 토큰을 지우면 됩니다.

## 10. GET /api/auth/me
헤더 `Authorization: Bearer <token>` 필수. 응답은 `{ "ok": true, "user": {...} }`입니다. 토큰이 없거나 만료·위조된 경우 401을 돌려줍니다.

## 11. POST /api/projects/{project_id}/actions/generate
선택한 운영항목의 공식 조항(official_docs)과 부정 후기(reviews, 최대 30건)를 모아 Claude API로 보완 초안을 만들고, actions 테이블에 저장한 뒤 결과를 돌려줍니다.

| 필드 | 필수 | 설명 |
|---|---|---|
| category_id | O | `CAT_PARKING`, `CAT_WAIT`, `CAT_FOOD`, `CAT_BOOTH` |
| action_id | X | 넣으면 그 개선과제를 **재생성**해 덮어씁니다(FR-AD-015). 없으면 새 과제(ACT_###)를 만듭니다. |
| use_llm | X | `false`면 API 키가 있어도 기본 템플릿을 씁니다(시연용). |

요청 (생성 / 재생성)
```json
{ "category_id": "CAT_PARKING" }
{ "category_id": "CAT_PARKING", "action_id": "ACT_005" }
```
응답 `201 Created` (아래는 API 키 없이 받은 실제 템플릿 응답입니다. 키가 있으면 `generator`가 `"claude-opus-5-5"`, `fallback_reason`이 null이고 `result` 문장이 Claude가 쓴 내용으로 바뀝니다.)
```json
{
  "ok": true, "action_id": "ACT_005", "regenerated": false,
  "generator": "fallback_template", "fallback_reason": "ANTHROPIC_API_KEY가 설정되지 않음(.env 확인)",
  "project_id": "PRJ_001", "category_id": "CAT_PARKING", "category_name": "주차",
  "result": {
    "issue_evidence": "한빛 강변 봄꽃축제의 주차 관련 후기 86건 중 부정 후기가 74건(86.0%)입니다. 주요 불편은 혼잡 15건, 공간 부족 9건, 사고 6건입니다. ...",
    "improvement_candidates": ["피크 시간대 진입로 분산 안내와 실시간 만차 정보 제공", "외곽 임시주차장 확충과 셔틀 배차 간격 단축"],
    "action_title": "주차 운영 보완: 피크 시간대 진입로 분산 안내와 실시간 만차 정보 제공",
    "ai_draft": "[관찰된 문제] 주차 항목에서 부정 후기 비율이 86.0%로 나타났습니다. [원인 가설] ... [실행 방안] ... [확인 지표] ...",
    "extra_check_needed": ["시간대별 주차장 만차 시각 기록", "셔틀 탑승 인원·배차 기록"],
    "evidence_review_ids": ["REV_0114", "REV_0183", "REV_0001"]
  },
  "inputs": { "official_clause_count": 1, "negative_review_count": 74, "reviews_sent": 30 }
}
```
- 화면 순서는 `issue_evidence`(이슈 근거) → `improvement_candidates`(보완 후보) → `ai_draft`(AI 보완 초안) → `extra_check_needed`(추가 확인 자료)입니다.
- `generator`가 `fallback_template`이면 API 키가 없거나 호출에 실패해서 기본 템플릿으로 만든 결과입니다. 이유는 `fallback_reason`에 들어 있어요. 응답 형식은 똑같아서 프론트는 키 없이도 개발할 수 있습니다.
- Claude 호출은 수십 초 걸릴 수 있습니다. 프론트에서 로딩 표시를 하고, fetch 제한 시간은 넉넉히(2분 이상) 잡아 주세요.
- `evidence_review_ids`는 실제로 보낸 후기 ID만 남기도록 서버에서 다시 걸러 냅니다.

**actions 테이블 저장 위치**
| 결과 항목 | actions 컬럼 |
|---|---|
| 이슈 근거 | review_finding |
| 보완 후보 + AI 보완 초안 | ai_draft (`[보완 후보]` 목록 다음에 `[AI 보완 초안]` 본문) |
| 과제명 | action_title |
| 추가 확인 자료 | extra_check_needed (줄마다 `- `) |
| 근거 후기 | evidence_review_ids (쉼표 구분) |
| 공식 조항 | official_clause (`[DOC_001 p.14] 조항...`), doc_id는 첫 조항 문서 |
| 단계 | stage = `초안`, 프로젝트 stage도 `초안`으로 변경 |

**LLM 설정 (.env)**
| 키 | 기본값 | 설명 |
|---|---|---|
| ANTHROPIC_API_KEY | (없음) | Claude API 키. 비우면 템플릿으로 응답 |
| CLAUDE_MODEL | `claude-opus-5-5` | 사용할 모델 |
| LLM_ENABLED | `true` | `false`면 항상 템플릿 |

호출은 공식 Anthropic Python SDK의 structured outputs(`client.beta.messages.parse` + Pydantic)로 JSON 형식을 보장합니다. 안전 분류기가 거절할 경우에 대비해 서버 측 대체 모델(`fallbacks: "default"`)도 켜 두었습니다.

---

## 알아 둘 점 (현재 스키마 및 운영 참고)
- 공용 DB에는 `01~20 SQL`이 모두 반영되어 있습니다(기존 10테이블 + Enterprise 협업 6테이블 = 총 16테이블). 로컬 DB를 새로 구축할 때는 `01~20 SQL` 순서대로 적용해 주세요.
- `official_docs.project_id`가 `10번 SQL`로 추가되어, 작업실에서 등록한 문서는 해당 프로젝트 전용으로 격리되며 나라장터 등 `project_id IS NULL` 문서만 축제 공용으로 공유됩니다.
- 원본 업로드 파일은 서버에 저장하지 않습니다. 텍스트 추출 직후 즉시 삭제(`original_file_deleted: true`)하며, 추출·PII 마스킹된 텍스트만 `official_docs.clause_summary`에 남습니다.
- ID(`USER_`, `PRJ_`, `DOC_`, `ACT_`, `ORG_` 등)는 현재 최대 번호 + 1 방식으로 생성합니다. 시연 이후 동시 요청이 많은 상용 환경에서는 시퀀스/UUID 방식으로 전환하는 것을 권장합니다.


---

## v1.2 추가 반영 사항 (2026-12-09 ~ 12-10)

### 1. 공식문서 업로드 확장 (`POST /api/projects/<project_id>/docs`)
- **지원 형식 확장:** `PDF`, `TXT` → **`PDF`, `HWPX`, `TXT`** + 직접 입력
  - `.hwpx` 파일은 추가 외부 패키지 없이 Python 표준 라이브러리(`zipfile`, `xml.etree.ElementTree`)로 본문 텍스트 추출
  - 텍스트 추출 직후 `finally` 블록에서 원본 파일 즉시 삭제 (`"original_file_deleted": true`)
- **개인정보(PII) 자동 마스킹:** 업로드 문서 및 직접 입력 텍스트 내 휴대폰·유선전화번호, 이메일, 주민등록번호를 자동 마스킹 후 DB 저장 (`"pii_masked": true`)

### 2. 프로젝트 수정 · 복제 · 삭제 API (`SCR_04` `⋮` 메뉴 대응)
| 메서드 | 경로 | 설명 | 요청 Body 예시 |
|---|---|---|---|
| `PATCH` | `/api/projects/<project_id>` | 프로젝트 이름·단계(`등록`/`대조`/`초안`) 수정 | `{"title": "새 제목", "stage": "대조"}` |
| `POST` | `/api/projects/<project_id>/duplicate` | 프로젝트 및 연관 개선과제(`actions`) 일괄 복제 | `{}` 또는 `{"title": "복사본 제목"}` |
| `DELETE` | `/api/projects/<project_id>` | 하위 `actions` 안전 정리 후 프로젝트 삭제 | 없음 |

### 3. 상주 실제 공식문서 · 프로젝트 · Gap SQL 추가 (`09_insert_sangju_official_docs_and_gap.sql`)
- 나라장터 상주 실제 공고/과업지시서 3건(`DOC_SJ_01~03`) + 상주 B2B 프로젝트(`PRJ_REAL_01`) + Gap 개선과제 4건(`ACT_SJ_01~04`)
- `GET /api/projects/PRJ_REAL_01/compare`로 실제 나라장터 조항 ↔ 상주 방문객 후기 대조 확인 가능

## 2026-12-10 추가: 선택한 과제·후기 근거로 초안 생성

`POST /api/projects/{project_id}/actions/generate`의 기존 요청 형식을 유지하며 다음 두 필드를 함께 추가할 수 있습니다.

```json
{
  "category_id": "CAT_PARKING",
  "tag_ids": ["TAG_PARK_JAM"],
  "review_ids": ["실제_후기_ID"],
  "use_llm": false
}
```

- `tag_ids`, `review_ids`: 둘 다 비어 있지 않은 문자열 배열. 각 최대 30개. `untagged`는 태그 미분류입니다.
- 서버는 프로젝트의 축제·운영 항목·부정 감성·선택 태그에 모두 일치하는 후기만 조회합니다. 다른 범위의 후기나 근거 없는 태그가 섞이면 `422`로 거절하고 저장하지 않습니다.
- 선택 모드의 프롬프트와 템플릿은 선택 후기만 근거로 사용합니다. 항목 전체 통계는 배경 정보로 구분합니다.
- 응답의 `inputs.selected_tag_ids`, `inputs.selected_review_ids`로 적용 범위를 확인하고, `result.evidence_review_ids`로 결과 근거를 확인합니다.
- 두 선택 필드를 생략한 기존 팀원 작업실의 요청은 기존 운영 항목 단위로 동작합니다.
- React 작업실은 과제별 대표 후기 최대 3건을 전달합니다. 과제 연결과 초안 포함 선택은 별도이며, 연결·선택 정보는 사용자·프로젝트별 브라우저 저장소에 보관합니다.
- 프로젝트 API의 서버 측 소유권 검사는 별도 보완 대상입니다. 화면의 사용자별 필터가 서버 권한 검사를 대체하지는 않습니다.


---

## v1.6 Enterprise 작업실 협업 API (`backend/collaboration.py` · `20_add_enterprise_collaboration.sql`)

> 모든 협업 API는 `Authorization: Bearer <token>` 헤더가 필수입니다(미인증 `401`).  
> 역할 코드: `admin` (관리자) · `editor` (편집자) · `viewer` (열람자 — 조회만 가능, 수정/삭제 API 호출 시 `403` 차단).

### 1. 조직 · 팀원
| 메서드 | 경로 | 권한 | 요청 / 응답 요약 |
|---|---|---|---|
| `POST` | `/api/orgs` | 로그인 | 요청 `{ "name": "상주시 축제기획팀" }` → `201` `{ "ok": true, "data": { "org_id", "name", "owner_id", "my_role": "admin" } }` |
| `GET` | `/api/orgs` | 로그인 | 내가 소속되거나 초대받은 조직 목록 반환 |
| `GET` | `/api/orgs/<org_id>/members` | 조직원 | 조직 팀원·초대 목록 (`member_id`, `user_id`, `user_name`, `invite_email`, `role`, `role_label`, `status`) |
| `POST` | `/api/orgs/<org_id>/invitations` | `admin` | 요청 `{ "email": "user@ex.com", "role": "editor" }` → `201` 초대 생성 (`status: "invited"`) |
| `POST` | `/api/orgs/invitations/<invite_id>/accept` | 초대 대상 | 본인 초대 수락 → `status: "active"`, `accepted_at` 저장 |
| `DELETE` | `/api/orgs/<org_id>/members/<user_id>` | `admin` | 팀원 제거 (마지막 관리자는 제거 불가 `400`) |

### 2. 프로젝트 참여 권한
| 메서드 | 경로 | 권한 | 요청 / 응답 요약 |
|---|---|---|---|
| `GET` | `/api/projects/<project_id>/members` | `admin\|editor\|viewer` | 프로젝트 참여자·역할 목록 및 `my_role` 반환 (소유자는 항상 `admin`) |
| `PUT` | `/api/projects/<project_id>/members/<user_id>` | `admin` | 요청 `{ "role": "admin" \| "editor" \| "viewer" }` → 참여자 추가/역할 수정 + 이력 기록 |
| `DELETE` | `/api/projects/<project_id>/members/<user_id>` | `admin` | 참여자 제거 (소유자는 제거 불가 `400`) |

### 3. 초안 검토
| 메서드 | 경로 | 권한 | 요청 / 응답 요약 |
|---|---|---|---|
| `PATCH` | `/api/projects/<project_id>/actions/<action_id>/review-status` | `editor\|admin` (`승인`은 `admin`) | 요청 `{ "status": "작성 중" \| "검토 요청" \| "보완 요청" \| "승인" }` → `requested_by/at`, `approved_by/at` 자동 저장 |
| `GET` | `/api/projects/<project_id>/actions/<action_id>/comments` | `admin\|editor\|viewer` | 초안 검토 의견 목록 (`comment_id`, `author_id`, `author_name`, `content`, `created_at`) |
| `POST` | `/api/projects/<project_id>/actions/<action_id>/comments` | `editor\|admin` | 요청 `{ "content": "..." }` → `201` 검토 의견 등록 + 이력 기록 (`viewer`는 `403`) |

### 4. 변경 이력 & 초안 버전 복원
| 메서드 | 경로 | 권한 | 요청 / 응답 요약 |
|---|---|---|---|
| `GET` | `/api/projects/<project_id>/history` | `admin\|editor\|viewer` | 수정 이력 목록 (`actor_name`, `target_type`, `target_id`, `action_type`, `summary`, `created_at`) |
| `GET` | `/api/projects/<project_id>/actions/<action_id>/versions` | `admin\|editor\|viewer` | 초안 이전 버전 목록 (`version_id`, `version_no`, `edited_draft`, `ai_draft`, `reason`, `created_at`) |
| `POST` | `/api/projects/<project_id>/actions/<action_id>/versions` | `editor\|admin` | 요청 `{ "reason": "regenerate_backup" }` → 재생성 전 현재 초안 스냅샷 보관 |
| `POST` | `/api/projects/<project_id>/actions/<action_id>/versions/<version_id>/restore` | `editor\|admin` | 복원 전 현재 초안 자동 백업(`restore_backup`) 후 선택 버전으로 복원 + 이력 기록 |

### 5. Pro 이용 방식 구분 (`users.subscription_mode`)
- `POST /api/auth/login`, `POST /api/auth/signup`, `GET /api/auth/me`, OAuth 로그인의 `user` 객체에 `plan_type`과 함께 `subscription_mode` 필드를 항상 반환합니다.
- 값: `"SINGLE"` (Pro · 행사 단건 이용) | `"RECURRING"` (Pro · 정기 이용) | `null` (Free / Enterprise 등 비-Pro)
- 요금제 화면 구분(12/16 확정): Free / Pro·행사 단건(`PRO`+`SINGLE`) / Pro·정기(`PRO`+`RECURRING`) / Enterprise. 기존 `PROJECT` 값은 20번 SQL에서 `PRO`+`SINGLE`로 변환
- 시연 계정 설정(`20번 SQL`): `USER_0003` 이솔바람 PD (`PRO` · `SINGLE`), `USER_0002` 박별빛 대리 (`PRO` · `RECURRING`). `USER_0001` 김한빛 주무관은 시연 메인 `ENTERPRISE` 계정으로 유지

### 6. 기존 작업실 API에 역할 권한 연결 (`app.py`, 공용 DB `20번 SQL` 적용 완료)
- 기존 `/api/projects*` API의 권한 검사(`_get_owned_project`)가 "소유자만"에서 **역할 기반**으로 바뀌었습니다. 소유자는 항상 `admin`, 그 외는 `project_members.role`입니다. 참여자가 아니면 `403 "이 프로젝트에 접근 권한이 없습니다"`.

| 기존 API | 필요 역할 | 비고 |
|---|---|---|
| `GET /api/projects` | 로그인 | 내가 만든 프로젝트 + **참여 중인 프로젝트**, 각 항목에 `my_role` |
| `GET /api/projects/{id}` | `viewer` | 응답에 `my_role`, `permissions { can_view, can_edit, can_request_review, can_approve, can_manage_members }` |
| `GET .../docs`, `GET .../compare`, `GET .../actions` | `viewer` | |
| `PATCH /api/projects/{id}`, `POST .../duplicate`, `POST .../docs` | `editor` | 열람자 `403 "열람자(viewer)는 수정 권한이 없습니다"` |
| `PATCH .../actions/{action_id}`, `DELETE .../actions/{action_id}`, `POST .../actions/generate` | `editor` | |
| `DELETE /api/projects/{id}` | `admin` | 편집자 `403 "관리자(admin) 권한이 필요합니다"` |

- `PATCH .../actions/{action_id}`의 `review_status`는 이제 **`작성 중`(옛 값 `검토전`)만** 받습니다. `검토 요청`·`보완 요청`·`승인`(옛 값 `검토중`·`확정`)은 요청자·승인자·시각 기록과 관리자 승인 검사를 위해 `PATCH .../review-status`로만 바꿀 수 있고, 기존 PATCH로 보내면 `409`입니다. `작성 중`으로 되돌리면 `approved_by/at`은 비워집니다.
- 초안 **재생성**(`POST .../actions/generate`에 `action_id` 포함) 직전 현재 초안을 `action_versions`에 자동 보관(`reason: regenerate_backup`)합니다.
- 프로젝트 이름·단계 수정, 자료 등록, 과제 수정·삭제, 초안 생성·재생성은 `project_history`에 자동 기록됩니다.


### Account saved tasks (SQL 21)
- Apply `21_add_account_saved_tasks.sql` once per database (rerunnable).
- All endpoints require `Authorization: Bearer <token>`; owner is taken only from that token.
- `GET /api/saved-tasks`: `{ok:true,data:[{kind,scope,key,payload}]}`.
- `PUT /api/saved-tasks`: idempotently save one task `{kind:"analysis",scope:festival_id,key:"주차|혼잡"}` or `{kind:"context",scope:"global",key:task.id,payload:task}`.
- `DELETE /api/saved-tasks`: same identity as PUT; deletes only the current user's task.
- `POST /api/saved-tasks/import`: `{source:browser_uuid,tasks:[...]}`. A transactional per-user/source receipt makes imports idempotent, including after later deletion. Only account-scoped legacy entries are eligible; shared/guest legacy entries are never adopted automatically.
- Workroom edit state and unsaved draft text remain separate from this task basket.

### Draft generation event conditions
`POST /api/projects/<project_id>/actions/generate` accepts optional `event_conditions` with string fields: `eventName`, `targetAudience`, `venue`, `purpose`, `keyGoals`, `constraints`, `draftScope`, `proposalLevel`, `evidenceStyle`, `documentStatus`, `documentNote`. Budget, staffing, duration and capacity constraints can be stated in `constraints`. `draft_purpose` is an optional alias for `purpose`; conflicting values are rejected with 400. Invalid fields/types/lengths are rejected before generation or saving.
The normalized conditions are passed to AI and fallback generation and stored in the action draft's condition snapshot. Response `inputs` contains `event_conditions`, `target_event_name`, and `reference_festival_name`. A missing condition is not invented. Reference festival observations must not be presented as events or achieved outcomes of the target festival. `generator: fallback_template` identifies the non-AI alternative.
