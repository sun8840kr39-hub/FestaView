export function readAnalysisTasks(key, storage = window.localStorage) {
  const raw = storage.getItem(key)
  if (raw === null) return []
  const value = JSON.parse(raw)
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string')) {
    throw new Error('Invalid saved task list')
  }
  return [...new Set(value)]
}
export function changeAnalysisTask(key, task, adding, storage = window.localStorage) {
  const previous = readAnalysisTasks(key, storage)
  const next = adding ? [...new Set([...previous, task])] : previous.filter(item => item !== task)
  storage.setItem(key, JSON.stringify(next))
  return next
}
export function loadAnalysisTasks(key) {
  try { return { items: readAnalysisTasks(key), error: false } }
  catch { return { items: [], error: true } }
}
