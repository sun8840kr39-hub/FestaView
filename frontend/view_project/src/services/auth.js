import { clearWorkspaceSnapshots } from './workspaceSnapshots'
import { useSyncExternalStore } from 'react'
const KEY = 'festaview-auth-token'
let state = { user: null, status: 'checking' }
const listeners = new Set()
let pending
const emit = next => { state = next; listeners.forEach(listener => listener()) }
const readToken = () => { try { return sessionStorage.getItem(KEY) } catch { return null } }
export async function authRequest(path, { method = 'GET', body, token = readToken() } = {}) {
  let response
  try { response = await fetch(`/api/auth/${path}`, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }) } catch { throw new Error('서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.') }
  let data
  try { data = await response.json() } catch { throw new Error('서버 응답을 확인할 수 없습니다.') }
  if (!response.ok || !data.ok) { const error = new Error(data.error || '요청을 처리하지 못했습니다.'); error.status = response.status; throw error }
  return data
}
export function logout() { clearWorkspaceSnapshots(); try {sessionStorage.removeItem(KEY)} catch { /* 저장소 사용 불가 */ } pending = null; emit({ user: null, status: 'anonymous' }) }
export async function initializeAuth() {
  if (pending) return pending
  const token = readToken()
  if (!token) { emit({ user: null, status: 'anonymous' }); return }
  pending = authRequest('me', { token }).then(data => { if (readToken() === token) emit({ user: data.user, status: 'authenticated' }) }).catch(error => {
    if (error.status === 401) logout()
    else { emit({ user: null, status: 'unavailable' }); pending = null }
  })
  return pending
}
export async function authenticate(mode, values) {
  const data = await authRequest(mode === 'signup' ? 'signup' : 'login', { method: 'POST', body: mode === 'signup' ? { name: values.name.trim(), email: values.email.trim(), password: values.password } : { email: values.email.trim(), password: values.password }, token: null })
  if (!data.token) throw new Error('로그인 정보를 확인할 수 없습니다.')
  const verified = await authRequest('me', { token: data.token })
  try { sessionStorage.setItem(KEY, data.token) } catch { throw new Error('로그인 상태를 유지할 수 없습니다. 브라우저 저장소 설정을 확인해 주세요.') }
  emit({ user: verified.user, status: 'authenticated' })
  return verified.user
}
export function useAuth() { return useSyncExternalStore(listener => { listeners.add(listener); return () => listeners.delete(listener) }, () => state) }

export function getAuthToken() { return readToken() }

export async function acceptSocialToken(token) {
  const verified = await authRequest('me', { token })
  if (!verified.user?.user_id) throw new Error('로그인 정보를 확인할 수 없습니다.')
  try { sessionStorage.setItem(KEY, token) } catch { throw new Error('로그인 상태를 저장할 수 없습니다.') }
  pending = Promise.resolve(verified)
  emit({ user: verified.user, status: 'authenticated' })
  return verified.user
}

export async function updateProfile(values) {
  const token = readToken()
  const userId = state.user?.user_id
  if (!token || !userId) throw new Error('다시 로그인해 주세요.')
  const data = await authRequest('me', { method: 'PATCH', token, body: { name: values.name.trim(), org_name: values.org_name.trim() } })
  if (!data.user || data.user.user_id !== userId) throw new Error('저장 결과를 확인할 수 없습니다.')
  if (readToken() !== token || state.user?.user_id !== userId) throw new Error('로그인 계정이 변경되었습니다. 다시 확인해 주세요.')
  emit({ user: data.user, status: 'authenticated' })
  return data.user
}
