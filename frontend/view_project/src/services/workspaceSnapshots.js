const PREFIX = 'festaview-workspace-view:'
const MAX_AGE = 5 * 60 * 1000
export function readWorkspaceSnapshot(key) {
  try {
    const entry = JSON.parse(sessionStorage.getItem(PREFIX + key) || 'null')
    return entry && Date.now() - entry.savedAt < MAX_AGE ? entry.value : null
  } catch { return null }
}
export function writeWorkspaceSnapshot(key, value) {
  try { sessionStorage.setItem(PREFIX + key, JSON.stringify({ value, savedAt: Date.now() })) } catch { /* Rendering never depends on cache availability. */ }
}
export function clearWorkspaceSnapshots() {
  try { for (const key of Object.keys(sessionStorage)) if (key.startsWith(PREFIX)) sessionStorage.removeItem(key) } catch { /* Storage unavailable. */ }
}
