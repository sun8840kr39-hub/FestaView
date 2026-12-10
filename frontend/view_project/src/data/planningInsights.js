import { filterSentences, ratio, tagDefinitions, topics } from './analysisModel.js'

// 운영계획 검토 안내입니다. 실제 사고·민원 접수 건수나 위험 예측 점수가 아닙니다.
const guidance = {
  '주차|혼잡': ['차량 진입 정체', '안전·혼잡', '진입·출차 경로, 분산 주차 안내와 교통 유도 인력'],
  '주차|공간 부족': ['주차 공간 부족', '운영 불편', '주차 수용 규모, 임시 주차장과 만차 안내'],
  '주차|사고·안전': ['차량·보행 동선 혼재', '안전·혼잡', '차량과 보행 통로 분리, 횡단 구간 안내'],
  '대기 줄|대기 과다': ['장시간 대기', '안전·혼잡', '대기 공간, 그늘·휴식 시설과 예상 대기 안내'],
  '대기 줄|동선 미흡': ['입장 줄·구매 줄 혼선', '안전·혼잡', '예매·현장 구매 줄 구분과 대기 동선 안내'],
  '대기 줄|입장 지연': ['입장 지연', '운영 불편', '입장 처리 인력, 게이트 운영과 프로그램 시작 안내'],
  '먹거리|취식 공간': ['취식 좌석 부족', '운영 불편', '취식 좌석 배치와 회전·청소 관리'],
  '먹거리|가격': ['가격·구성 불만', '가격·안내', '사전 가격표, 판매 구성과 현장 문의 창구'],
  '먹거리|맛·위생': ['음식·청결 관리 불만', '위생·품질', '식품 취급 기준과 조리·취식 공간 청결 관리'],
  '부스|위치·안내': ['부스 위치 안내 부족', '가격·안내', '부스 배치도, 안내 표지와 안내소 운영'],
  '부스|밀집': ['부스 주변 통행 불편', '안전·혼잡', '부스 간격, 통행 공간과 혼잡 구간 관리'],
  '부스|프로그램': ['체험 운영 안내 불일치', '운영 불편', '프로그램 운영 시간과 변경 사항 공지'],
}
export function buildReviewIssues(rows, topic = '전체', sort = 'safety') {
  return tagDefinitions.filter(item => topic === '전체' || item.topic === topic).map(item => {
    const matches = filterSentences(rows, item)
    const negatives = matches.filter(row => row.sentiment === '부정')
    const total = rows.filter(row => row.topic === item.topic).length
    const key = `${item.topic}|${item.tag}`
    const [title, group, check] = guidance[key]
    return { ...item, key, title, group, check, count: matches.length, negative: negatives.length, topicTotal: total, share: ratio(negatives.length, total), evidenceIds: negatives.map(row => row.id) }
  }).filter(item => item.negative > 0).sort((a, b) => {
    if (sort === 'safety') {
      const groupOrder = Number(b.group === '안전·혼잡') - Number(a.group === '안전·혼잡')
      if (groupOrder) return groupOrder
    }
    return b.negative - a.negative || b.share - a.share || a.key.localeCompare(b.key, 'ko')
  })
}
export function buildStrengths(rows, topic = '전체') {
  return topics.filter(name => topic === '전체' || name === topic).map(name => {
    const all = rows.filter(row => row.topic === name)
    const positive = all.filter(row => row.sentiment === '긍정')
    return { topic: name, total: all.length, count: positive.length, share: ratio(positive.length, all.length), examples: positive.slice(0, 2), tags: [...new Set(positive.map(row => row.tag))] }
  })
}
