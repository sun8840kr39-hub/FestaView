export function safeReturnPath(value) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || /[\\\r\n]/.test(value)) return '/'
  try { const url = new URL(value, window.location.origin); return url.origin === window.location.origin && !url.pathname.startsWith('/auth/') ? url.pathname + url.search + url.hash : '/' } catch { return '/' }
}
export function authUrl(mode = 'login', returnTo = window.location.pathname + window.location.search + window.location.hash) {
  return `/auth/${mode === 'signup' ? 'signup' : 'login'}?returnTo=${encodeURIComponent(safeReturnPath(returnTo))}`
}
