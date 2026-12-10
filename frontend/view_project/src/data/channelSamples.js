export const collectionChannels = ['네이버 블로그', '네이버 카페', '카카오맵', '네이버지도']

// 기존 목업 문장에 UI 시연용 채널을 배정합니다. 실제 수집 채널 판정/전체 채널 집계가 아닙니다.
export function withChannelSamples(data) {
  let index = 0
  return {
    ...data,
    topics: data.topics.map(topic => ({ ...topic, negativeCount: data.issues.filter(issue => issue.topicName === topic.name).reduce((sum, issue) => sum + issue.negativeCount, 0) })),
    issues: data.issues.map(issue => ({ ...issue, reviews: issue.reviews.map(review => {
      const sequence = index++
      return { ...review, source: collectionChannels[sequence % collectionChannels.length], sourceId: `DEMO_${String(sequence + 1).padStart(3, '0')}`, sampleId: `DEMO_${String(sequence + 1).padStart(3, '0')}`, sentiment: '부정' }
    }) })),
    basisDetails: '문장 단위 화면 시연입니다. 전체 목업 집계와 대표 근거 표본은 별도 모수입니다. 채널 구분은 UI 시연값이며 채널 필터는 대표 근거만 필터링합니다. 전체 집계는 전체 채널 기준으로 유지됩니다. 항목별 문장 수는 중복 집계된 기존 목업 값입니다. 실제 분석 데이터 연결 시 문장별 단일 항목 기준으로 교체해야 합니다.',
    chartNote: '전체 채널 목업 집계 기준 · 마우스 또는 키보드 포커스로 분모·분자를 확인하세요.',
    issueFootNote: '비중 = 해당 문제의 부정 문장 ÷ 해당 항목 문장',
    disclosure: '목업 시연값입니다. 채널 필터는 대표 근거 표본에 적용되며 전체 집계는 유지됩니다. 기존 항목별 집계에는 중복이 있어 합계가 전체 분석 문장 수와 다릅니다.',
    evidenceDescriptionFormat: '{topic} 언급 {mentions}건 중 해당 문제 부정 {negative}건 · 전체 채널 집계',
    reviewCountLabel: '대표 근거 표본',
    issueSortNote: '부정 문장 많은 순',
    saveNote: '현재 브라우저에 보관합니다. 실제 작업실 저장은 API 연결 후 제공됩니다.',
    savedNote: '현재 브라우저에 담겼어요. 다시 누르면 취소됩니다.',
  }
}
