// 화면 동작 확인용 예시입니다. 팀 DB의 실제 문장이나 공식 가상 데이터가 아닙니다.
export const channels = ['네이버 블로그', '네이버 카페', '카카오맵', '네이버지도']
export const sentiments = ['부정', '긍정', '중립']
export const topics = ['주차', '대기 줄', '먹거리', '부스']
export const tagDefinitions = [
  { topic: '주차', tag: '혼잡', keywords: ['진입 대기', '차량 정체'], texts: ['주차장 입구에서 차량이 오래 정체됐어요.', '주차장 진입 안내가 빨라 편했어요.', '오후에 주차장 입구를 이용했어요.'] },
  { topic: '주차', tag: '공간 부족', keywords: ['만차', '임시 주차장'], texts: ['주차장이 만차여서 빈자리를 찾기 어려웠어요.', '임시 주차장에 자리가 넉넉했어요.', '행사장 옆 임시 주차장을 이용했어요.'] },
  { topic: '주차', tag: '사고·안전', keywords: ['보행 동선', '차량 분리'], texts: ['차량과 보행 동선이 겹쳐 불안했어요.', '차량과 보행 동선이 분리돼 안심됐어요.', '주차장에서 보행 통로를 따라 이동했어요.'] },
  { topic: '대기 줄', tag: '대기 과다', keywords: ['대기 시간', '줄'], texts: ['체험 줄이 길어 오래 기다렸어요.', '대기 시간이 짧아 체험하기 편했어요.', '체험 입구에 대기 줄이 있었어요.'] },
  { topic: '대기 줄', tag: '동선 미흡', keywords: ['줄 구분', '안내'], texts: ['입장 줄과 현장 구매 줄이 섞여 혼란스러웠어요.', '줄을 구분하는 안내가 명확했어요.', '현장 구매 줄을 따라 이동했어요.'] },
  { topic: '대기 줄', tag: '입장 지연', keywords: ['게이트', '입장 시간'], texts: ['입장이 지연돼 첫 프로그램을 놓쳤어요.', '예정된 시간에 바로 입장할 수 있었어요.', '오후 프로그램 시작 전에 입장했어요.'] },
  { topic: '먹거리', tag: '취식 공간', keywords: ['테이블', '좌석'], texts: ['음식을 먹을 좌석이 부족했어요.', '테이블이 넉넉해 편하게 식사했어요.', '푸드존 테이블에서 식사했어요.'] },
  { topic: '먹거리', tag: '가격', keywords: ['가격표', '구성'], texts: ['가격에 비해 음식 구성이 아쉬웠어요.', '가격에 맞는 구성이 만족스러웠어요.', '가격표를 확인한 뒤 메뉴를 주문했어요.'] },
  { topic: '먹거리', tag: '맛·위생', keywords: ['음식 관리', '청결'], texts: ['음식 주변 청결 관리가 아쉬웠어요.', '음식이 맛있고 조리 공간도 깨끗했어요.', '현장에서 조리하는 음식을 주문했어요.'] },
  { topic: '부스', tag: '위치·안내', keywords: ['배치도', '위치'], texts: ['부스 배치도가 없어 위치를 찾기 어려웠어요.', '배치도가 잘 보여 부스를 쉽게 찾았어요.', '안내소 옆 부스를 방문했어요.'] },
  { topic: '부스', tag: '밀집', keywords: ['통로', '혼잡'], texts: ['부스 사이 통로가 좁아 이동이 불편했어요.', '부스 사이 통로가 넓어 이동이 편했어요.', '중앙 통로를 따라 부스를 둘러봤어요.'] },
  { topic: '부스', tag: '프로그램', keywords: ['체험', '운영 안내'], texts: ['체험 운영 시간이 안내와 달라 아쉬웠어요.', '안내된 시간에 체험이 진행돼 좋았어요.', '오후 체험 프로그램에 참여했어요.'] },
]
const distributions = [
  ['부정', '부정', '긍정', '중립', '부정', '긍정', '중립', '긍정', '부정', '부정', '부정', '긍정'],
  ['부정', '부정', '긍정', '중립', '부정', '부정', '부정', '중립', '부정', '부정', '부정', '긍정'],
  ['부정', '긍정', '긍정', '중립', '부정', '긍정', '중립', '긍정', '부정', '긍정', '부정', '중립'],
  ['부정', '긍정', '긍정', '중립', '부정', '부정', '중립', '긍정', '부정', '긍정', '부정', '중립'],
]
export const sampleSentences = topics.flatMap((topic, topicIndex) =>
  distributions[topicIndex].map((sentiment, index) => {
    const definition = tagDefinitions[topicIndex * 3 + Math.floor(index / 4)]
    const id = topicIndex * 12 + index + 1
    const day = 12 + index % 3
    return { id: `UI_SENT_${String(id).padStart(3, '0')}`, reviewId: `UI_REV_${String(id).padStart(3, '0')}`, topic, tag: definition.tag, sentiment, channel: channels[index % 4], date: `2025-04-${day}`, text: `${definition.texts[sentiments.indexOf(sentiment)]} (${index % 4 + 1}번 시연 예시)`, url: null }
  })
)
export const actualSummary = {
  name: '상주 실제 축제 3건 통합', reviews: 100, sentences: 314, negativeRatio: 41.4,
  topics: [{ name: '대기 줄', ratio: 67.9 }, { name: '주차', ratio: 41.9 }, { name: '부스', ratio: 37.1 }, { name: '먹거리', ratio: 33.1 }],
  channels: [{ name: '네이버 블로그', count: null, ratio: 41.3 }, { name: '네이버 카페', count: 6, ratio: 0 }, { name: '카카오맵', count: 6, ratio: 83.3 }, { name: '네이버지도', count: 9, ratio: 44.4 }],
}
export function filterSentences(rows, filters = {}) {
  return rows.filter(row => (!filters.channel || filters.channel === '전체' || row.channel === filters.channel) && (!filters.period || filters.period === 'full' || row.date === filters.period) && (!filters.topic || filters.topic === '전체' || row.topic === filters.topic) && (!filters.tag || filters.tag === '전체' || row.tag === filters.tag) && (!filters.sentiment || filters.sentiment === '전체' || row.sentiment === filters.sentiment))
}
export function summarize(rows) {
  return { total: rows.length, reviews: new Set(rows.map(row => row.reviewId)).size, ...Object.fromEntries(sentiments.map(sentiment => [sentiment, rows.filter(row => row.sentiment === sentiment).length])) }
}
export const ratio = (part, total) => total ? Number((part * 100 / total).toFixed(1)) : 0
