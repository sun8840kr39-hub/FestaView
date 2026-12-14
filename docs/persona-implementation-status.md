# FestaView PM 페르소나 기준과 현재 구현

2026-12-14 로컬 코드 확인 기준. 실제 PM 인터뷰 결과가 아닌 축제 대행사 7년 차 PM 페르소나 가설이다. DB 원본 URL 보유 여부와 실제 결제·소셜 인증 성공 여부는 이번 점검에서 검증하지 않았다.

| 판단 기준 | 최신 구현 상태 | 남은 과제 | 코드 근거 |
|---|---|---|---|
| 우리 행사 조건 | 프로젝트 생성은 이름·대상 축제 입력. 대상 관객·규모·장소·예산 등 구조화 입력 미구현 | 행사 조건 입력·저장·초안 전달은 작업실 담당과 협의 | frontend/view_project/src/pages/WorkspacePage.jsx |
| 4대 운영 항목 | 주차·대기 줄·먹거리·부스 분석, 세부 문제와 후기 연결 | 편의·안전·안내의 추가 분류체계 및 검수 필요 | frontend/view_project/src/components/OperationsAnalysis.jsx |
| 전체 수치 기준 | 요약 API에서 전체 세부 문제·채널 집계 제공. 비로그인도 전체 건수·비율, 후기 내용만 최대 10문장 | 전체 집계와 제한된 후기 열람 구분 유지 | backend/app.py, frontend/view_project/src/services/festivalAnalysis.js |
| 긍정 비율 | API 실제 긍정 건수 / 전체 문장. 나머지는 중립·기타로 분리 | 중립 제외 이력과 현재 등록 문장의 차이를 안내할 필요 | frontend/view_project/src/utils/sentimentCounts.js |
| 표본 부족 | 홈·운영 항목·시기환경 분포에 30문장 미만 표시/강조 완화 | 30은 UI 주의 기준이며 통계적 신뢰 보장 기준이 아님. 후기 창 등 일관성 추가 점검 | frontend/view_project/src/utils/sampleSize.js |
| 출처·인용 | 채널·작성일·후기 ID 표시와 인용 복사 구현 | 실제 원문 URL API 연결 및 원문 열기 미연결 | frontend/view_project/src/components/CopyCitation.jsx |
| 감성 분류 설명 | 사이드바/분석 버튼에서 점수 막대그래프 안내. 친절 +1, 혼잡 -2, 합계 -1 예시와 예외 설명 | 규칙별 실제 매칭 근거·분석 이력 UI 추가 검토 | frontend/view_project/src/components/AnalysisCriteria.jsx |
| 분류 품질 | DB 부정 라벨과 문맥 점수가 어긋나면 분류 확인 필요 표시 | 검수·최신 버전 재평가 및 정확도 표시 범위 확정 | frontend/view_project/src/services/reviewHighlights.js |
| 작성일과 방문일 | 시기 분석의 후기 작성 월 기준과 실제 방문일 차이 안내 존재 | 실제 방문일·개최 회차로 단정하지 않기 | frontend/view_project/src/components/TimingBubbles.jsx, AnalysisCriteria.jsx |
| 분석 이력 | summary에 analysis 블록, 워드클라우드에 사전 버전 표시 | 실행일·중립 제외·검증 범위 등 이력 통합 UI 필요 | backend/app.py, frontend/view_project/src/components/SentimentCloud.jsx |
| 저장 신뢰성 | 분석 과제 저장 성공 후 UI 갱신, 실패·복원 오류 재시도. 성공 알림 3초 후 페이드아웃 | 과제는 브라우저 저장이며 서버 동기화가 아님 | frontend/view_project/src/services/analysisTaskStorage.js |
| 실행 계획·성과 | 선택 과제의 근거로 초안 생성 연결은 존재 | 담당·일정·비용·목표지표 및 성과 검증은 별도 설계 | 작업실 담당 범위, 이번 변경 제외 |
| 로그인·플랜 | 비로그인 가입 안내와 FREE 플랜 이용 안내 구분, 요금제 연결 | 유료 한도·결제·권한 정책은 확정/구현과 구분 | frontend/view_project/src/components/WorkspaceInvitation.jsx |

## 검증 수치 해석

기존 backend/analysis/감성분석_100문장_검증리포트.md는 2026-12-10의 90개 규칙 엔진 평가다.
- 전체 100문장 일치율: 78.0% (78/100)
- 긍·부정 이진 분류 정확도: 83.9% (78/93)
- 둘은 분모와 평가 범위가 다르므로 '정확도 약 80%'로 통합하지 않는다.
- 현재 backend/analytics.py의 사전 버전은 KNU-5pt-v1.3.1이다. 과거 평가 수치를 최신 버전의 검증 성능으로 표시하지 않는다.

## 다음 우선순위

1. 분석 담당: 원문 URL 추적, 최신 규칙 검증, 분석 이력·데이터 범위 표시.
2. 작업실 담당: 대상 관객·예상 규모·장소 유형·시기를 입력받아 초안에 전달.
3. 공동 협의: 실행 행동·담당·일정·성과 지표와 서버 저장 범위 확정.

운영 항목을 바로 확장하기보다 기존 분류 품질을 검수하고 안전·편의·정보 안내의 공통 태그 적용을 검토한다. 페르소나 우선순위는 실제 기획자 인터뷰로 검증해야 한다.
