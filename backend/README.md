# Flask + MySQL 연결 테스트 (festival_review)

> 전체 API 목록, 파라미터, 응답 예시는 **API_SPEC.md**에 있습니다. 프론트 팀에는 이 파일을 전달해 주세요.
> 12/9 오후 업데이트: 회원가입·로그인 API와 AI 보완 초안 API를 추가했습니다. **먼저 Workbench에서 `mysql_final/08_alter_users_password.sql`을 실행**하고(users에 password_hash 컬럼 추가), `pip install -r requirements.txt`를 다시 실행한 뒤, `.env.example`에 새로 생긴 SECRET_KEY·ANTHROPIC_API_KEY 항목을 본인 `.env`에 옮겨 주세요.
> 12/9 오전 업데이트: API 4개를 추가했습니다(축제 목록, 프로젝트 목록·생성, 공식문서 등록, 대조). flask-cors와 pypdf가 추가됐으니 `pip install -r requirements.txt`를 한 번 더 실행해 주세요.

## 준비물
- Python 3.10 이상
- MySQL에 `mysql_final`의 01~06 SQL을 실행해 둔 상태

## 1. 처음 한 번만: 설치 (Windows 명령 프롬프트 기준)
1. 이 폴더(app.py가 있는 곳)를 탐색기로 연 다음, 주소창에 `cmd`를 입력하고 Enter를 누릅니다. 명령 프롬프트가 열립니다.
2. 가상환경을 만들고 켭니다.
   ```
   python -m venv venv
   venv\Scripts\activate
   ```
   (macOS는 `python3 -m venv venv` → `source venv/bin/activate`)
3. 패키지를 설치합니다.
   ```
   pip install -r requirements.txt
   ```
4. 아래 명령으로 `.env` 파일을 만든 뒤, `DB_PASSWORD`에 본인 MySQL root 비밀번호를 넣습니다.
   ```
   copy .env.example .env
   ```

## 2. 실행
```
venv\Scripts\activate
python app.py
```
`Running on http://127.0.0.1:5000`이 보이면 서버가 켜진 것입니다. 끌 때는 Ctrl+C를 누릅니다.

## 3. 브라우저로 테스트
주소창에 아래 주소를 차례로 붙여 넣어 확인합니다.

| 순서 | 주소 | 확인할 것 |
|---|---|---|
| ① | http://127.0.0.1:5000/api/health | reviews 667 |
| ② | http://127.0.0.1:5000/api/festivals/FST_REAL_01/summary | 상주곶감축제: overall 235건, 4개 항목(주차·대기 줄·먹거리·부스) |
| ③ | http://127.0.0.1:5000/api/festivals/FST_REAL_01/reviews?limit=10 | 후기 10건, total 235 |
| ④ | http://127.0.0.1:5000/api/festivals/FST_REAL_01/reviews?category_id=CAT_FOOD&sentiment=부정&source=네이버 블로그 | total 39 |
| ⑤ | http://127.0.0.1:5000/api/festivals/NOPE/summary | 404 오류 메시지 |

축제 ID: 가상 축제는 FST_DEMO_01~04, 상주 축제는 FST_REAL_01(곶감), FST_REAL_02(이야기), FST_REAL_03(모자)입니다.

## 3-1. Claude API 키 (AI 보완 초안용, 선택)
- 키가 없어도 서버는 정상 동작합니다. `/actions/generate`는 기본 템플릿으로 응답하고 `generator: "fallback_template"`으로 표시돼요.
- 실제 AI 초안을 쓰려면 Claude Console(platform.claude.com)에서 API 키를 만든 뒤 `.env`의 `ANTHROPIC_API_KEY=`에 넣고 서버를 다시 켜세요. 사용량만큼 요금이 나갑니다.
  (Anthropic CLI `ant`를 쓴다면 `ant auth login`으로 로그인해도 서버가 그 자격 증명을 자동으로 씁니다. Claude Code를 같이 쓰는 경우, Claude Code가 자체 `/login` 만료를 경고하면 먼저 `/login`을 다시 해 주세요.)
- 키 값은 `.env`에만 두고 코드나 GitHub에 절대 올리지 않습니다.

## 4. Postman으로 테스트
1. Postman에서 Import를 누르고 `postman_collection.json`을 선택합니다. 이미 가져왔다면 지우고 다시 가져와 주세요.
2. 왼쪽에 "얼렁뚝딱 festival_review API" 컬렉션이 생깁니다. 요청 0번부터 14번까지 순서대로 Send합니다.
   - 10번(프로젝트 생성)을 처음 보내면 PRJ_004가 만들어집니다. 11~14번은 이 PRJ_004를 씁니다. 응답의 project_id가 다르면 URL을 그 값으로 바꿔 주세요.
   - 11번은 Body 탭 → form-data의 file 줄에서 Select Files로 PDF나 TXT를 고른 뒤 Send합니다. 응답에 `"original_file_deleted": true`가 나오면 원본이 삭제된 것입니다.
   - 14번에서 방금 등록한 조항이 항목별로 후기와 나란히 나오면 성공입니다.
3. 서버 주소가 다르면 컬렉션의 Variables 탭에서 `base_url`을 바꿉니다.
4. 15~22번: 회원가입 → 로그인(토큰이 컬렉션 변수 `token`에 자동 저장) → 19번 내 정보 → 20~22번 AI 초안 순서로 보냅니다.
   - 15번을 두 번째 보내면 409(중복)가 정상입니다.
   - 20번 응답의 action_id가 ACT_005가 아니면 21번 본문의 action_id를 그 값으로 바꿔 주세요.
5. 테스트로 만든 데이터를 지우고 처음 상태로 돌리려면 Workbench에서 01→02→03→04→06을 다시 실행합니다(새 01에는 password_hash가 이미 들어 있어 08은 필요 없음).

## API 명세
### GET /api/festivals/{festival_id}/summary
축제 하나의 전체 및 4대 항목별 긍정/부정 건수와 비율을 돌려줍니다. 후기가 없는 항목도 0건으로 나옵니다.
```json
{ "ok": true,
  "festival": {"festival_id": "FST_REAL_01", "name": "상주곶감축제", "region": "경북 상주시"},
  "overall": {"total": 235, "positive": 132, "negative": 103, "positive_pct": 56.2, "negative_pct": 43.8},
  "categories": [{"category_id": "CAT_PARKING", "category_name": "주차", "total": 15, "positive": 8, "negative": 7, "positive_pct": 53.3, "negative_pct": 46.7}, "..."] }
```

### GET /api/festivals/{festival_id}/reviews
| 파라미터 | 예시 | 설명 |
|---|---|---|
| category_id | CAT_PARKING, CAT_WAIT, CAT_FOOD, CAT_BOOTH | 운영항목 |
| sentiment | 긍정, 부정 | 다른 값은 400 오류 |
| source | 네이버 블로그, 네이버 지도, 네이버 카페, 카카오맵 | 수집 채널. 응답의 `available_sources`에 해당 축제의 채널 목록이 있습니다. |
| limit / offset | 20 / 0 | 페이지(limit 최대 100) |

응답의 `total`은 필터 조건에 맞는 전체 건수, `data`는 현재 페이지의 후기 목록입니다. 각 후기에는 review_id, 항목, 태그(미분류면 null), 감성, 채널, 내용, 작성일이 들어 있습니다.

그 밖에 연결 확인용으로 `/api/health`, `/api/festivals/sentiment`, `/api/reviews`도 그대로 남겨 두었습니다.

## 자주 나는 오류
- `Access denied for user 'root'`: `.env`의 비밀번호가 틀렸습니다.
- `Can't connect to MySQL server`: MySQL 서비스가 꺼져 있습니다. Windows 서비스에서 MySQL80을 시작해 주세요.
- `Unknown database 'festival_review'`: Workbench에서 01_create_tables.sql을 먼저 실행해야 합니다.
- `cryptography package is required`: `pip install -r requirements.txt`를 다시 실행해 주세요.
- 한글 주소가 깨질 때: 브라우저에서는 그대로 입력해도 되고, Postman은 컬렉션의 요청을 그대로 쓰면 됩니다.

## GitHub에 올릴 때
- `.env`에는 DB 비밀번호, SECRET_KEY, ANTHROPIC_API_KEY가 들어 있으므로 절대 올리지 않습니다. 함께 드린 `.gitignore`에 `.env`, `.env.*`(단 `.env.example`은 올림), `venv/`, `__pycache__/`가 들어 있습니다.
- 올리기 전에 `git status`로 `.env`가 목록에 없는지 확인해 주세요.
- 팀원에게는 `.env.example`만 공유하고, 각자 자기 비밀번호로 `.env`를 만들게 합니다.
