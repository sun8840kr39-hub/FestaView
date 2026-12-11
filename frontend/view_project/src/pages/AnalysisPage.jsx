import TimingBubbles from '../components/TimingBubbles'
import SentimentCloud from '../components/SentimentCloud'
import AnalysisSectionNav from '../components/AnalysisSectionNav'


import ReviewHighlight from '../components/ReviewHighlight'
import { useNavigate } from 'react-router'
import AppLink from '../utils/AppLink'
import { useAuth } from '../services/auth'
import { useEffect, useRef, useState } from 'react'
import AnalysisSummary from '../components/AnalysisSummary'
import OperationsAnalysis from '../components/OperationsAnalysis'
import defaults from '../data/operationsData'
import { getApi } from '../services/api'
import { loadFestivalAnalysis, operationsView } from '../services/festivalAnalysis'
import { authUrl } from '../utils/authNavigation'
import '../components/AnalysisHeader.css'
import './AnalysisPageTop.css'

function LiveEvidence({ reviews, initial, festival_id, onClose }) {
  const { user } = useAuth()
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
  useEffect(() => { ref.current.showModal() }, [])
  const scopeIds = initial.reviewIds ? new Set(initial.reviewIds) : null
  const filtered = reviews.filter(row => (!scopeIds || scopeIds.has(row.review_id)) && (category_name === '전체' || row.category_name === category_name) && (tag_name === '전체' || (row.tag_name || '태그 미분류') === tag_name) && (source === '전체' || row.source === source) && (sentiment === '전체' || row.sentiment === sentiment))
  const pageSize = 10
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const activePage = user ? Math.min(reviewPage, pageCount) : 1
  const shown = filtered.slice((activePage - 1) * pageSize, activePage * pageSize)
  const returnTo = `/?screen=SCR_02&festival_id=${encodeURIComponent(festival_id)}&evidence=${encodeURIComponent(JSON.stringify({ topic: category_name, tag: tag_name, channel: source, sentiment }))}`
  return <dialog className={`scr02-modal scr02-sheet${closing ? ' is-closing' : ''}`} ref={ref} aria-label="후기 근거 전체 보기" onCancel={event => { event.preventDefault(); requestClose() }} onClose={onClose}>
    <header><h2>{initial.title || '후기 근거 전체 보기'}</h2><button type="button" onClick={requestClose} aria-label="닫기">×</button></header>
    <div className="scr02-panel-filters">
      <label>항목<select value={category_name} onChange={e => {setCategory(e.target.value);setTag('전체');setReviewPage(1)}}>{['전체',...new Set(reviews.map(row => row.category_name))].map(value => <option key={value}>{value}</option>)}</select></label>
      <label>세부 문제<select value={tag_name} onChange={e => {setTag(e.target.value);setReviewPage(1)}}>{['전체',...new Set(reviews.filter(row => category_name==='전체'||row.category_name===category_name).map(row => row.tag_name || '태그 미분류'))].map(value => <option key={value}>{value}</option>)}</select></label>
      <label>감성<select value={sentiment} onChange={e => {setSentiment(e.target.value);setReviewPage(1)}}>{['전체',...new Set(reviews.map(row => row.sentiment))].map(value => <option key={value}>{value}</option>)}</select></label>
      <label>수집 채널<select value={source} onChange={e => {setSource(e.target.value);setReviewPage(1)}}>{['전체',...new Set(reviews.map(row => row.source))].map(value => <option key={value}>{value}</option>)}</select></label>
    </div><p aria-live="polite">전체 {filtered.length}문장 중 {shown.length}문장 표시</p>
    {shown.map(row => <article className="scr02-panel-review" key={row.review_id}><header><span>{row.source} · {row.review_id}</span><span className="scr02-risk">{row.sentiment}</span></header><blockquote><ReviewHighlight highlights={row.highlights} text={row.content} /></blockquote><footer>{row.created_at || '작성일 미상'} · {row.category_name} / {row.tag_name || '태그 미분류'}</footer></article>)}
    {!filtered.length && <p>조건에 맞는 후기가 없습니다.</p>}
    {user && pageCount > 1 && <nav className="evidence-pages" aria-label="후기 근거 페이지"><button disabled={activePage===1} onClick={()=>setReviewPage(activePage-1)}>이전</button><span>{activePage} / {pageCount}</span><button disabled={activePage===pageCount} onClick={()=>setReviewPage(activePage+1)}>다음</button></nav>}
    {!user && filtered.length>10 && <p>후기 근거를 더 확인하려면 <AppLink href={authUrl('login',returnTo)}>로그인</AppLink>해 주세요.</p>}
  </dialog>
}
export default function AnalysisPage({ openRequest }) {
  const navigate = useNavigate()
  const [festivals,setFestivals]=useState([])
  const [festival_id,setFestivalId]=useState(new URLSearchParams(window.location.search).get('festival_id') || '')
  const [loaded,setLoaded]=useState(null)
  const [error,setError]=useState('')
  const [retry,setRetry]=useState(0)
  const [channel,setChannel]=useState('전체')
  const [saved,setSaved]=useState([])
  const [evidence,setEvidence]=useState(() => {try {return JSON.parse(new URLSearchParams(window.location.search).get('evidence'))}catch{return null}})
  const [panel,setPanel]=useState(null)
  const dialog=useRef(null)
  useEffect(()=>{const controller=new AbortController();getApi('/festivals',controller.signal).then(body=>{setFestivals(body.data);setFestivalId(previous=>body.data.some(item=>item.festival_id===previous)?previous:body.data[0]?.festival_id||'')}).catch(e=>{if(e.name!=='AbortError')setError(e.message)});return()=>controller.abort()},[retry])
  useEffect(()=>{if(!festival_id)return;const controller=new AbortController();setLoaded(null);setError('');setChannel('전체');loadFestivalAnalysis(festival_id,controller.signal).then(setLoaded).catch(e=>{if(e.name!=='AbortError')setError(e.message)});return()=>controller.abort()},[festival_id,retry])
  useEffect(()=>{if(openRequest?.type)setPanel(openRequest.type)},[openRequest])
  useEffect(()=>{if(panel && dialog.current&&!dialog.current.open)dialog.current.showModal()},[panel])
  const festival=festivals.find(item=>item.festival_id===festival_id)
  const data=loaded?operationsView(defaults,loaded.summary,loaded.reviews):null
  const choose=id=>{setFestivalId(id);setEvidence(null);const url=new URL(window.location.href);url.searchParams.set('festival_id',id);url.searchParams.delete('evidence');navigate(url.pathname + url.search + url.hash, { replace: true })}
  return <div className="fv-analysis-stack">
    <div className="fv-analysis-header"><div className="app"><div className="main-head">
      <div className="page-heading"><div><h1>축제 분석</h1><p className="page-description">방문객 후기에서 운영 문제를 발견하고 개선 과제로 연결하세요.</p></div><button className="button task-shortcut" onClick={()=>setPanel('tasks')}>저장한 개선 과제 <b className="task-count">{saved.length}</b></button></div>
      <div className="filterbar"><div className="filter-fields"><label className="select-field"><span>축제</span><select value={festival_id} onChange={e=>choose(e.target.value)} disabled={!festivals.length}>{['실제','가상'].map(type=><optgroup label={`${type} 축제`} key={type}>{festivals.filter(item=>item.data_type===type).map(item=><option key={item.festival_id} value={item.festival_id}>{item.name}</option>)}</optgroup>)}</select></label><label className="select-field"><span>분석 기간</span><select value="all" disabled><option value="all">{festival?.analysis_period || '전체 기간'}</option></select></label></div>{festival&&<span className="demo-badge">{festival.data_type} 축제</span>}</div>
      {loaded&&<div className="scr02-channel-filter" role="group" aria-label="후기 채널 선택">{['전체',...loaded.available_sources].map(source=><button className={`scr02-channel-chip${channel===source?' active':''}`} type="button" key={source} aria-pressed={channel===source} onClick={()=>setChannel(source)}>{source}<span>{loaded.reviews.filter(row=>source==='전체'||row.source===source).length}</span></button>)}</div>}
      <p className="scr02-channel-note">요약과 차트는 등록된 자료 기준입니다. 채널 선택은 감성 표현과 후기 근거에 적용됩니다. 하단 시기·환경 분석은 전체 실제 축제 기준입니다.</p>{festival?.name === '담양대나무축제' && loaded?.summary.overall.total === 148 && loaded?.summary.overall.negative === 148 && <p className="scr02-channel-note" role="note">현재 담양 자료는 부정으로 선별된 148문장입니다. 표시 비율은 등록된 자료 내 비율이며, 축제 전체 후기의 부정 비율을 의미하지 않습니다.</p>}
    </div></div></div>
    {error ? <p role="alert">{error} <button onClick={()=>setRetry(value=>value+1)}>다시 시도</button></p> : !loaded ? <p role="status">분석 자료를 불러오는 중입니다.</p> : <>
      <AnalysisSectionNav />
      <div id="analysis-summary" className="fv-analysis-section">
      <AnalysisSummary data={{totalCount:loaded.summary.overall.total,mentionCount:loaded.summary.categories.reduce((sum,row)=>sum+row.total,0),negativeCount:loaded.summary.overall.negative,showPositive:true}} />
      </div>
      <div id="analysis-tasks" className="fv-analysis-section">
      <OperationsAnalysis key={festival_id} storageKey={`festaview-issues-${festival_id}`} data={data} channel={channel} onSavedChange={setSaved} onOpenEvidence={setEvidence} />
      </div>
      <div id="analysis-expressions" className="fv-analysis-section">
        <SentimentCloud key={festival_id} festivalId={festival_id} categories={loaded.summary.categories} channel={channel} />
      </div>
      {evidence&&<LiveEvidence reviews={loaded.reviews} initial={evidence} festival_id={festival_id} onClose={()=>setEvidence(null)} />}
    </>}
    <div id="analysis-timing" className="fv-analysis-section"><TimingBubbles /></div>
    <dialog ref={dialog} className="analysis-top-dialog" onClose={()=>setPanel(null)} onCancel={event=>{event.preventDefault();dialog.current.close();setPanel(null)}} aria-label={panel==='tasks'?'저장한 개선 과제':'이용 가이드'}><h2>{panel==='tasks'?'저장한 개선 과제':'이용 가이드'}</h2>{panel==='tasks'?<><ul>{saved.map(value=><li key={value}>{value.replace('|',' · ')}</li>)}</ul>{!saved.length&&<p>아직 저장한 개선 과제가 없습니다.</p>}<p>이 과제 목록은 현재 브라우저에만 저장됩니다.</p></>:<p>운영 항목과 세부 문제를 선택해 실제 후기 근거를 확인하세요.</p>}<button onClick={()=>{dialog.current.close();setPanel(null)}}>확인</button></dialog>
  </div>
}
