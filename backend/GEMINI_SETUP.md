# Gemini 초안 생성 연결

backend/.env에 다음 설정을 넣습니다. 키는 채팅, 프론트엔드, Git에 넣지 않습니다.

```dotenv
LLM_PROVIDER=gemini
GEMINI_API_KEY=발급받은_API_키
GEMINI_MODEL=gemini-3.5-flash-lite
LLM_ENABLED=true
```

기존 DB·로그인 설정은 유지합니다. 키만 변경하면 다음 생성 요청에 반영됩니다.
모델·제공자 설정 변경 또는 최초 코드 반영 후에는 백엔드를 재시작하세요.

백엔드 폴더에서 연결 확인:
```powershell
.\.venv\Scripts\python.exe -B check_gemini.py
```
실제 API를 소량 호출하지만 DB나 기존 초안은 변경하지 않습니다.
OK 확인 후 작업실에서 행사 조건과 자료·과제를 선택하고 초안을 생성합니다.
응답 generator가 Gemini 모델이면 실제 생성, fallback_template이면 기본 템플릿입니다.
429는 한도/할당량, 403은 권한, 404는 모델 설정을 확인합니다.
무료 여부와 한도는 AI Studio에서 확인하며 자동 결제나 다른 유료 모델 재시도는 하지 않습니다.

공식 API: https://ai.google.dev/api/generate-content
