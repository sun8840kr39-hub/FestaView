# FestaView (페스타뷰) — 축제 운영문서·방문 후기 통합 분석 플랫폼

> 동아 MX School 6회차 핵심 프로젝트 · **얼렁뚝딱팀** (`이가영` · `신윤주` · `박시윤` · `이종혁`)

## 폴더 구조
- `backend/` — Flask REST API 서버 (`app.py`), MySQL 9테이블 SQL (`01~09`), API 명세서 (`API_SPEC.md`), 원클릭 시연 `.bat`, 샘플 `.hwpx`
- `frontend/` — HTML/CSS/JS 기반 프론트엔드 화면 (`workspace.html`: 내 축제 작업실 `SCR_04~05` 구현, 추가 화면 순차 반영)

## 프론트엔드 빠른 확인
- `frontend/workspace.html` 파일을 브라우저에서 직접 열거나, VS Code **Live Server**로 실행하여 화면을 확인할 수 있습니다.

## 백엔드 · DB 빠른 실행 (Windows)
1. `backend/.env.example`을 복사해 `backend/.env` 생성 후 본인 `DB_PASSWORD` 입력
2. `backend/1_패키지설치_및_DB구축.bat` 더블클릭 (`pip install` + MySQL `festival_review` 9테이블 자동 적재)
3. `backend/2_서버실행.bat` 더블클릭 (`http://127.0.0.1:5000/api/health`, `/api/projects/PRJ_REAL_01/compare` 자동 오픈)
4. `backend/3_HWPX_업로드_시연.bat` 더블클릭 (실제 나라장터 `.hwpx` 업로드·PII 마스킹·원본 즉시 삭제 시연)

자세한 내용은 `backend/팀원_실행가이드.md` 및 `backend/API_SPEC.md`를 참고하세요.
