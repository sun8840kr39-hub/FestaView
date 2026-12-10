import { useSyncExternalStore } from 'react'

export const BASKET_EVENT = 'festaview:issues-changed'
const PREFIX = 'festaview-issues-'

function snapshot() {
  try {
    const result = {}
    Object.keys(localStorage).filter(key => key.startsWith(PREFIX)).sort().forEach(key => {
      try {
        const value = JSON.parse(localStorage.getItem(key))
        if (Array.isArray(value)) result[key.slice(PREFIX.length)] = [...new Set(value.filter(item => typeof item === 'string'))]
      } catch { /* Ignore one damaged entry without hiding the other festivals. */ }
    })
    return JSON.stringify(result)
  } catch { return '{}' }
}

function subscribe(notify) {
  const onStorage = event => { if (!event.key || event.key.startsWith(PREFIX)) notify() }
  window.addEventListener('storage', onStorage)
  window.addEventListener(BASKET_EVENT, notify)
  window.addEventListener('focus', notify)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(BASKET_EVENT, notify)
    window.removeEventListener('focus', notify)
  }
}

export function useAnalysisBasketSnapshot() {
  return useSyncExternalStore(subscribe, snapshot, () => '{}')
}

export function connectProjectTasks(previous, ids) {
  return { ...previous, linked: [...new Set([...(previous.linked || []), ...ids])] }
}

export function disconnectProjectTask(previous, id) {
  return { ...previous, linked: previous.linked.filter(value => value !== id), selected: previous.selected.filter(value => value !== id) }
}

export function selectedEvidenceRequests(tasks, limit = 30) {
  const groups = new Map()
  for (const task of tasks) {
    if (!task.reviews.length) throw new Error(`${task.name} 과제에 연결된 후기 근거가 없습니다.`)
    if (!groups.has(task.category_id)) groups.set(task.category_id, { category_id: task.category_id, tag_ids: [], review_ids: [] })
    const group = groups.get(task.category_id)
    group.tag_ids.push(task.tag_id)
    group.review_ids.push(...task.reviews.map(review => review.review_id))
  }
  return [...groups.values()].map(group => {
    group.tag_ids = [...new Set(group.tag_ids)].sort()
    group.review_ids = [...new Set(group.review_ids)]
    if (group.review_ids.length > limit || group.tag_ids.length > limit) throw new Error('한 운영 항목의 후기 근거는 최대 30건입니다. 과제를 나누어 작성해 주세요.')
    return { ...group, scopeKey: `${group.category_id}|${group.tag_ids.join(',')}` }
  })
}
