import { lockBodyScroll } from '../utils/bodyScrollLock'
import { isFreePlan } from '../services/planAccess'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '../services/auth'
import { authUrl } from '../utils/authNavigation'
import WorkspaceInvitation from './WorkspaceInvitation'
import { useNavigate } from 'react-router'
import ReviewHighlight from './ReviewHighlight'
import CopyCitation from './CopyCitation'
import { evidenceRank, needsLabelCheck } from '../services/reviewHighlights'

export default function LiveEvidence({ reviews, initial, festival_id, onClose, loading = false, error = '', onRetry }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [invitation,setInvitation] = useState(false)
  const [closing, setClosing] = useState(false)
  const closeTimer = useRef(null)
  useEffect(() => () => window.clearTimeout(closeTimer.current), [])
  const requestClose = () => {
    if (closeTimer.current !== null) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onClose()
      return
    }
    setClosing(true)
    closeTimer.current = window.setTimeout(onClose, 220)
  }
  const [reviewPage, setReviewPage] = useState(1)
  const ref = useRef(null)
  const [category_name, setCategory] = useState(initial.topic || '전체')
  const [tag_name, setTag] = useState(initial.tag || '전체')
  const [source, setSource] = useState(initial.channel || '전체')
  const [sentiment, setSentiment] = useState(initial.sentiment || '전체')
  useEffect(() => { ref.current.showModal(); const unlock = lockBodyScroll(); return unlock }, [])
  const scopeIds = initial.reviewIds ? new Set(initial.reviewIds) : null
  const filtered = reviews.filter(row => (!scopeIds || scopeIds.has(row.review_id)) && (category_name === '전체' || row.category_name === category_name) && (tag_name === '전체' || (row.tag_name || '태그 미분류') === tag_name) && (source === '전체' || row.source === source) && (sentiment === '전체' || row.sentiment === sentiment)).map((row, order) => ({ row, order })).sort((a, b) => evidenceRank(a.row) - evidenceRank(b.row) || a.order - b.order).map(item => item.row)
  const pageSize = 10
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const activePage = user ? Math.min(reviewPage, pageCount) : 1
  const shown = filtered.slice((activePage - 1) * pageSize, activePage * pageSize)
  const returnTo = `/?screen=SCR_02&festival_id=${encodeURIComponent(festival_id)}&evidence=${encodeURIComponent(JSON.stringify({ topic: category_name, tag: tag_name, channel: source, sentiment }))}`
  return createPortal(<><dialog className={`scr02-modal scr02-sheet${closing ? ' is-closing' : ''}`} ref={ref} aria-label="후기 근거 전체 보기" onCancel={event => { event.preventDefault(); requestClose() }} onClose={onClose}>
    <header><h2>{initial.title || '후기 근거 전체 보기'}</h2><button type="button" onClick={requestClose} aria-label="닫기">×</button></header>
    {error && <p role="alert">{error} {onRetry && <button onClick={onRetry}>다시 시도</button>}</p>}
    {loading && <p role="status">후기 근거를 불러오는 중입니다.</p>}
    <div className="scr02-panel-filters">
      <label>항목<select value={category_name} onChange={e => {setCategory(e.target.value);setTag('전체');setReviewPage(1)}}>{[...new Set(['전체', category_name, ...reviews.map(row => row.category_name)])].map(value => <option key={value}>{value}</option>)}</select></label>
      <label>세부 문제<select value={tag_name} onChange={e => {setTag(e.target.value);setReviewPage(1)}}>{['전체',...new Set(reviews.filter(row => category_name==='전체'||row.category_name===category_name).map(row => row.tag_name || '태그 미분류'))].map(value => <option key={value}>{value}</option>)}</select></label>
      <label>감성<select value={sentiment} onChange={e => {setSentiment(e.target.value);setReviewPage(1)}}>{['전체',...new Set(reviews.map(row => row.sentiment))].map(value => <option key={value}>{value}</option>)}</select></label>
      <label>수집 채널<select value={source} onChange={e => {setSource(e.target.value);setReviewPage(1)}}>{['전체',...new Set(reviews.map(row => row.source))].map(value => <option key={value}>{value}</option>)}</select></label>
    </div>{!loading && !error && <p aria-live="polite">전체 {filtered.length}문장 중 {shown.length}문장 표시</p>}
    {(!user || isFreePlan(user)) && filtered.length>10 && <div className="review-access-inline"><button type="button" onClick={()=>setInvitation(true)}>{user?'이용 범위 알아보기 →':'후기 근거 더 보기 →'}</button></div>}
    {shown.map(row => <article className="scr02-panel-review" key={row.review_id}><header><span>{row.source} · {row.review_id}</span><span className="scr02-risk" title={needsLabelCheck(row) ? '저장된 분류는 부정이지만 문맥 분석에서는 부정 표현이 확인되지 않았습니다.' : undefined}>{needsLabelCheck(row) ? '분류 확인 필요' : row.sentiment}</span></header><blockquote><ReviewHighlight highlights={row.highlights} text={row.content} /></blockquote><footer>{row.created_at || '작성일 미상'} · {row.category_name} / {row.tag_name || '태그 미분류'} <CopyCitation review={row} /></footer></article>)}
    {!loading && !error && !filtered.length && <p>조건에 맞는 후기가 없습니다.</p>}
    {user && pageCount > 1 && <nav className="evidence-pages" aria-label="후기 근거 페이지"><button disabled={activePage===1} onClick={()=>setReviewPage(activePage-1)}>이전</button><span>{activePage} / {pageCount}</span><button disabled={activePage===pageCount} onClick={()=>setReviewPage(activePage+1)}>다음</button></nav>}

  </dialog>{invitation && <WorkspaceInvitation variant={isFreePlan(user)?"upgrade":"reviews"} onViewPlans={()=>navigate('/?screen=SCR_08')} onClose={()=>setInvitation(false)} onAuthenticate={mode=>navigate(authUrl(mode,returnTo))}/>}</>, document.body)
}
