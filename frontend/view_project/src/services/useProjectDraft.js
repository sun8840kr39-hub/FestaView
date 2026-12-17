import { useEffect, useRef, useState } from 'react'
import { getAuthToken } from './auth'

export default function useProjectDraft(projectId, draft, applyDraft) {
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const revision = useRef(0)
  const baseline = useRef(draft)
  const current = useRef(draft)
  const ready = useRef(false)
  const pending = useRef(false)
  const blocked = useRef(false)
  const apply = useRef(applyDraft)
  current.current = draft; apply.current = applyDraft
  const path = `/api/projects/${encodeURIComponent(projectId)}/draft-document`
  const request = async (method, body) => {
    const response = await fetch(path, { method, headers: { Authorization: `Bearer ${getAuthToken()}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
    const result = await response.json()
    if (!response.ok || !result.ok) { const err = new Error(result.error || '초안을 저장하지 못했습니다.'); err.status = response.status; throw err }
    return result.data
  }
  const load = async () => {
    if (pending.current || (ready.current && current.current !== baseline.current)) return
    try {
      const row = await request('GET')
      revision.current = row?.revision || 0
      if (row) { baseline.current = row.draft; current.current = row.draft; apply.current(row.draft); setStatus('saved') }
      else { baseline.current = current.current; setStatus('local') }
      ready.current = true; blocked.current = false; setError('')
    } catch (err) { setError(err.message); setStatus('error') }
  }
  const save = async () => {
    if (!ready.current || pending.current || blocked.current) return
    pending.current = true; setStatus('saving'); setError('')
    const value = current.current
    try {
      const row = await request('PUT', { draft: value, revision: revision.current })
      revision.current = row.revision; baseline.current = value
      setStatus(current.current === value ? 'saved' : 'changed')
    } catch (err) { blocked.current = err.status === 409; setError(err.message); setStatus('error') }
    finally { pending.current = false }
  }
  useEffect(() => { load(); const onFocus = () => load(); window.addEventListener('focus', onFocus); return () => window.removeEventListener('focus', onFocus) }, [projectId])
  useEffect(() => {
    if (!ready.current || blocked.current || status === 'error' || draft === baseline.current || pending.current) return
    const timer = setTimeout(save, 1000)
    return () => clearTimeout(timer)
  }, [draft, status])
  useEffect(() => {
    const warn = event => { if (current.current !== baseline.current || pending.current) { event.preventDefault(); event.returnValue = '' } }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])
  return { status, error, save, reload: load }
}
