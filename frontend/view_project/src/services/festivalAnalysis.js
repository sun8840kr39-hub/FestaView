import { sentimentCounts } from '../utils/sentimentCounts'
import { enrichReviewHighlights } from './reviewHighlights'
import { getApi } from './api'
export async function loadFestivalAnalysis(festival_id, signal) {
  const base = `/festivals/${encodeURIComponent(festival_id)}`
  const summary = await getApi(`${base}/summary`, signal)
  const first = await getApi(`${base}/reviews?limit=100&offset=0`, signal)
  const reviews = [...first.data]
  for (let offset = 100; offset < first.total && !(first.review_limited || first.guest_limited); offset += 100) {
    const page = await getApi(`${base}/reviews?limit=100&offset=${offset}`, signal)
    reviews.push(...page.data)
  }
  const expected = (first.review_limited || first.guest_limited) ? Math.min(first.limit, first.total) : first.total
  if (new Set(reviews.map(item => item.review_id)).size !== expected) throw new Error('조회 중 자료가 변경됐습니다. 다시 시도해 주세요.')
  return { summary, reviews: await enrichReviewHighlights(reviews, signal), available_sources: first.available_sources || [], guest_limited: !!(first.review_limited || first.guest_limited) }
}
export function operationsView(defaults, summary, reviews, guestLimited = false) {
  const topics = summary.categories.map(item => ({ ...item, name: item.category_name, mentionCount: item.total, negativeCount: item.negative, negativeRatio: item.negative_pct, positiveCount: item.positive, ...sentimentCounts(item.total,item.positive,item.negative) }))
  const grouped = new Map()
  for (const review of reviews.filter(item => item.sentiment === '부정')) {
    const key = `${review.category_id}|${review.tag_id || 'untagged'}`
    if (!grouped.has(key)) grouped.set(key, { topicName: review.category_name, name: review.tag_name || '태그 미분류', negativeCount: 0, reviews: [] })
    const issue = grouped.get(key)
    issue.negativeCount++
    issue.reviews.push({ ...review, sampleId: review.review_id, sourceId: review.review_id, date: review.created_at, textBefore: review.content, highlight: '', textAfter: '', link: null })
  }
  if (Array.isArray(summary.issues)) {
    const aggregate = summary.issues.map(row => ({ category_id: row.category_id, tag_id: row.tag_id, topicName: row.category_name, name: row.tag_name || '태그 미분류', negativeCount: row.negative,
      reviews: grouped.get(`${row.category_id}|${row.tag_id || 'untagged'}`)?.reviews || [],
      shareRatio: Number((row.negative / (topics.find(topic => topic.category_id === row.category_id)?.mentionCount || 1) * 100).toFixed(1)) }))
    return { ...defaults, topics, issues: aggregate, allCount: summary.overall.total,
      chartNote: '항목별 전체 등록 문장 기준 · 채널 필터는 후기 근거에만 적용됩니다.',
      issueSortNote: '전체 부정 문장 많은 순', issueFootNote: '비중 = 해당 문제의 전체 부정 문장 ÷ 해당 항목 전체 문장',
      disclosure: '세부 문제의 건수·비율은 로그인 여부와 관계없이 전체 등록 문장 기준입니다. 무료 회원의 후기 열람은 선택한 조건별 최대 10문장입니다.',
      saveNote: '선택한 과제는 로그인한 계정에 저장됩니다.', savedNote: '계정에 저장한 과제입니다. 다른 기기에서도 확인할 수 있어요.' }
  }
  const issues = [...grouped.values()].map(item => ({ ...item, shareRatio: Number((item.negativeCount / (topics.find(topic => topic.name === item.topicName)?.mentionCount || 1) * 100).toFixed(1)) }))
  return { ...defaults, topics, issues, allCount: summary.overall.total, chartNote: '항목별 전체 문장 기준 · 채널 필터는 후기 근거에 적용됩니다.', issueSortNote: '부정 문장 많은 순', issueFootNote: '비중 = 해당 문제의 부정 문장 ÷ 해당 항목 전체 문장', disclosure: guestLimited ? `로그인 전에는 최근 후기 ${reviews.length}건만 세부 문제에 반영됩니다. 로그인하면 전체 후기 기준으로 집계됩니다. 상단 차트는 전체 문장 기준입니다.` : '세부 문제는 부정 문장의 태그별 집계입니다. 태그가 없는 문장은 미분류로 표시합니다.', basisDetails: '전체 수집 기간의 문장 단위 집계입니다. 항목별 부정 문장 수를 해당 항목 전체 문장 수로 나눕니다. 안전·혼잡 표시는 검토 항목이며 사고 발생률이 아닙니다.', saveNote: '선택한 과제는 로그인한 계정에 저장됩니다.', savedNote: '계정에 저장한 과제입니다. 다른 기기에서도 확인할 수 있어요.' }
}
