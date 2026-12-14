import { useEffect, useRef, useState } from 'react'
import './CopyCitation.css'

// 보고서·제안서에 붙여 넣을 인용 문구. 원문 URL은 수집 데이터에 없어 채널·작성일·후기 ID로 출처를 밝힌다.
export function citationText(review, festivalName) {
  const text = (review.content ?? `${review.textBefore || ''}${review.highlight || ''}${review.textAfter || ''}`).trim()
  const date = review.created_at || review.date
  const festival = festivalName || review.festival_name
  const source = [review.source, date && `${date} 작성`, festival && `${festival} 방문 후기`].filter(Boolean).join(', ')
  const id = review.review_id || review.sourceId
  return `“${text}” (${source}${id ? ` · FestaView 후기 ID ${id}` : ''})`
}

async function writeClipboard(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text)
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.append(area)
  area.select()
  const ok = document.execCommand('copy')
  area.remove()
  if (!ok) throw new Error('copy failed')
}

export default function CopyCitation({ review, festivalName }) {
  const [state, setState] = useState('idle')
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = async () => {
    try { await writeClipboard(citationText(review, festivalName)); setState('done') } catch { setState('error') }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setState('idle'), 2000)
  }
  const label = state === 'done' ? '복사됨' : state === 'error' ? '복사 실패' : '인용 복사'
  return <button type="button" className={`fv-copy-citation${state === 'done' ? ' is-done' : ''}`} onClick={copy} title="원문과 출처(채널·작성일·후기 ID)를 보고서 인용 형식으로 복사합니다." aria-live="polite">{label}</button>
}
