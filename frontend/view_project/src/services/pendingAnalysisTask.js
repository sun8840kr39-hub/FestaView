const KEY = 'festaview-pending-analysis-task-v1'
const MAX_AGE = 30 * 60 * 1000
export function rememberAnalysisTask(festivalId, key) {
  if (!festivalId || !key) throw new Error('선택한 과제를 확인할 수 없습니다.')
  sessionStorage.setItem(KEY, JSON.stringify({ festivalId, key, createdAt: Date.now() }))
}
export function consumeAnalysisTask(festivalId) {
  try {
    const task = JSON.parse(sessionStorage.getItem(KEY) || 'null')
    if (!task) return null
    if (!task.createdAt || Date.now() - task.createdAt > MAX_AGE) { sessionStorage.removeItem(KEY); return null }
    if (task.festivalId !== festivalId || typeof task.key !== 'string') return null
    sessionStorage.removeItem(KEY)
    return task.key
  } catch { return null }
}
