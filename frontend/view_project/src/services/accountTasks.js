import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { getAuthToken, useAuth } from './auth'
import { readAccountAnalysisBasket } from './analysisTaskStorage'

const records = new Map()
const empty = JSON.stringify({ tasks: [], loading: false, error: '' })
function record(id) {
  if (!records.has(id)) records.set(id, { tasks: [], loading: false, loaded: false, error: '', listeners: new Set(), text: empty, pending: null, mutating: false })
  return records.get(id)
}
function emit(state) {
  state.text = JSON.stringify({ tasks: state.tasks, loading: state.loading || state.mutating, error: state.error })
  state.listeners.forEach(fn => fn())
}
async function request(method = 'GET', body, path = '', expectedToken = getAuthToken()) {
  const token = getAuthToken()
  if (token !== expectedToken) throw new Error('로그인 계정이 변경되었습니다. 다시 확인해 주세요.')
  if (!token) throw new Error('로그인 후 과제를 저장해 주세요.')
  const response = await fetch('/api/saved-tasks' + path, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const result = await response.json()
  if (token !== getAuthToken()) throw new Error('로그인 계정이 변경되었습니다. 다시 확인해 주세요.')
  if (!response.ok || !result.ok) throw new Error(result.error || '계정 과제를 저장하지 못했습니다.')
  return result
}
function legacyTasks(id) {
  const tasks = []
  try {
    for (const [scope, keys] of Object.entries(readAccountAnalysisBasket(id))) {
      for (const key of keys) tasks.push({ kind: 'analysis', scope, key })
    }
    const contexts = JSON.parse(localStorage.getItem(`festaview-context-tasks-v1-${id}`) || '[]')
    if (Array.isArray(contexts)) for (const payload of contexts) if (payload?.id && payload?.scope) tasks.push({ kind: 'context', scope: 'global', key: payload.id, payload })
  } catch { /* Remote tasks remain available if local storage is blocked. */ }
  return tasks
}
async function migrate(id, token) {
  const tasks = legacyTasks(id)
  if (!tasks.length) return
  // A server-side receipt prevents deleted tasks from being re-imported on later visits.
  let source
  try {
    source = localStorage.getItem('festaview-task-import-device-v1')
    if (!source) { source = crypto.randomUUID(); localStorage.setItem('festaview-task-import-device-v1', source) }
  } catch { throw new Error('기존 과제 이전을 위해 브라우저 저장소 접근을 허용해 주세요.') }
  await request('POST', { source, tasks }, '/import', token)
}
export function refreshAccountTasks(id) {
  if (!id) return Promise.resolve()
  const state = record(id)
  if (state.pending) return state.pending
  if (state.mutating) return Promise.resolve()
  const token = getAuthToken()
  state.loading = true; emit(state)
  state.pending = (async () => {
    await migrate(id, token)
    const result = await request('GET', undefined, '', token)
    state.tasks = result.data; state.loaded = true; state.error = ''
  })().catch(error => { state.error = error.message || '계정 과제를 불러오지 못했습니다.' }).finally(() => {
    state.loading = false; state.pending = null; emit(state)
  })
  return state.pending
}
export function useAccountTasks() {
  const { user } = useAuth()
  const id = user?.user_id
  const state = id ? record(id) : null
  const text = useSyncExternalStore(notify => {
    if (!state) return () => {}
    state.listeners.add(notify); return () => state.listeners.delete(notify)
  }, () => state?.text || empty, () => empty)
  useEffect(() => {
    if (!id) return
    refreshAccountTasks(id)
    const refresh = () => { if (!document.hidden) refreshAccountTasks(id) }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => { window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh) }
  }, [id])
  async function change(task, adding) {
    const token = getAuthToken()
    if (!id) throw new Error('로그인 후 과제를 저장해 주세요.')
    if (state.pending) await state.pending
    if (!state.loaded || state.error) throw new Error(state.error || '과제를 불러온 뒤 다시 시도해 주세요.')
    if (state.mutating) throw new Error('이전 과제를 저장 중입니다. 잠시 후 다시 시도해 주세요.')
    state.mutating = true; emit(state)
    try {
      await request(adding ? 'PUT' : 'DELETE', task, '', token)
      const remaining = state.tasks.filter(row => !(row.kind === task.kind && row.scope === task.scope && row.key === task.key))
      state.tasks = adding ? [...remaining, task] : remaining
      state.error = ''
    } finally { state.mutating = false; emit(state) }
  }
  const snapshot = useMemo(() => JSON.parse(text), [text])
  return { ...snapshot, save: task => change(task, true), remove: task => change(task, false), reload: () => refreshAccountTasks(id) }
}
