import { getAuthToken } from './auth'
import { enrichReviewHighlights } from './reviewHighlights'


export async function workspaceApi(path, { method = 'GET', body, form, signal, timeout = 15000 } = {}) {
  const controller = new AbortController()
  const abort = () => controller.abort()
  signal?.addEventListener('abort', abort, { once: true })
  if (signal?.aborted) controller.abort()
  const timer = setTimeout(abort, timeout)
  try {
    const token = getAuthToken()
    const response = await fetch(`/api${path}`, {
      method, signal: controller.signal,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(form ? { body: form } : body ? { body: JSON.stringify(body) } : {}),
    })
    const data = await response.json()
    if (!response.ok || data.ok === false) { const error = new Error(data.error || '요청을 처리하지 못했습니다.'); error.status = response.status; throw error }
    return data
  } catch (error) {
    if (error.name === 'AbortError' && !signal?.aborted) throw new Error('응답 시간이 길어지고 있습니다. 잠시 후 다시 확인해 주세요.')
    throw error
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}

export function comparisonTasks(data) {
  return data.categories.flatMap(category => category.top_negative_tags.map(tag => ({
    id: `${category.category_id}:${tag.tag_id}`,
    category_id: category.category_id, tag_id: tag.tag_id,
    category_name: category.category_name, name: tag.tag_name, count: tag.count,
    total: category.review_stats.total,
    percent: category.review_stats.total ? Math.round(tag.count / category.review_stats.total * 1000) / 10 : 0,
    clauses: category.official_clauses || [],
    reviews: (category.reviews || []).filter(review => review.tag_id === tag.tag_id && review.sentiment === '부정').slice(0, 3),
    gap: category.has_gap,
  })))
}

export async function loadWorkspaceComparison(project, signal) {
  const data = await workspaceApi(`/projects/${encodeURIComponent(project.project_id)}/compare?sample=20&sentiment=${encodeURIComponent('부정')}`, { signal })
  const summary = await workspaceApi(`/festivals/${encodeURIComponent(project.festival_id)}/summary`, { signal })
  const first = await workspaceApi(`/festivals/${encodeURIComponent(project.festival_id)}/reviews?limit=100&offset=0&sentiment=${encodeURIComponent('부정')}`, { signal })
  const reviews = [...first.data]
  const isLimited = first.review_limited || first.guest_limited
  for (let offset = 100; offset < first.total && !isLimited; offset += 100) {
    const page = await workspaceApi(`/festivals/${encodeURIComponent(project.festival_id)}/reviews?limit=100&offset=${offset}&sentiment=${encodeURIComponent('부정')}`, { signal })
    reviews.push(...page.data)
  }
  const expected = isLimited ? Math.min(first.limit, first.total) : first.total
  if (new Set(reviews.map(row => row.review_id)).size !== expected) throw new Error('조회 중 후기 자료가 변경됐습니다. 다시 불러와 주세요.')
  const highlightedReviews = await enrichReviewHighlights(reviews, signal)
  // Keep complete issue counts independent from plan-limited review samples.
  data.categories = data.categories.map(category => {
    const categoryReviews = highlightedReviews.filter(row => row.category_id === category.category_id)
    const tags = (summary.issues || []).filter(issue => issue.category_id === category.category_id).map(issue => ({
      tag_id: issue.tag_id || 'untagged', tag_name: issue.tag_name || '태그 미분류', count: issue.negative,
    }))
    return { ...category, reviews: categoryReviews.map(row => ({ ...row, tag_id: row.tag_id || 'untagged' })), top_negative_tags: tags.sort((a, b) => b.count - a.count) }
  })
  return data
}

export function readWorkroom(key) {
  try { return JSON.parse(localStorage.getItem(key) || '{}') || {} } catch { return {} }
}
