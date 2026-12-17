import { getAuthToken } from './auth'
export async function getApi(path, signal) {
  const token = getAuthToken()
  const response = await fetch(`/api${path}`, { signal, headers: token ? { Authorization: `Bearer ${token}` } : {} })
  let body
  try { body = await response.json() } catch { throw new Error('자료를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.') }
  if (!response.ok || !body.ok) { const error = new Error(body.error || '데이터를 불러오지 못했습니다.'); error.status = response.status; throw error }
  return body
}
