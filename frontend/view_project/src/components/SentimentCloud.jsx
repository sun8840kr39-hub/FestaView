import ReviewPageStatus from './ReviewPageStatus'
import { isFreePlan } from '../services/planAccess'
import useRetainedQuery from '../services/useRetainedQuery'
import DataRefreshFrame from '../components/DataRefreshFrame'
import CollageWords from './CollageWords'
import { useEffect, useRef, useState } from 'react'
import { getAuthToken, useAuth } from '../services/auth'
import ReviewHighlight from './ReviewHighlight'
import CopyCitation from './CopyCitation'
import WorkspaceInvitation from './WorkspaceInvitation'
import { useNavigate } from 'react-router'
import { authUrl } from '../utils/authNavigation'
import './SentimentCloud.css'

async function read(path, signal) {
  const token=getAuthToken()
  const response=await fetch(`/api${path}`,{signal,headers:token?{Authorization:`Bearer ${token}`}:{}})
  const body=await response.json()
  if(!response.ok || !body.ok) throw new Error(body.error || '감성 표현을 불러오지 못했습니다.')
  return body
}
function TermEvidence({festivalId,item,filters,onClose}) {
  const ref=useRef(null),timer=useRef(null)
  const [closing,setClosing]=useState(false),[page,setPage]=useState(0)
  const {user}=useAuth()
  const navigate=useNavigate()
  const [invitation,setInvitation]=useState(false)
  useEffect(()=>{ref.current.showModal();return()=>clearTimeout(timer.current)},[])
  const query=useRetainedQuery(JSON.stringify([festivalId,item.term,item.polarity,filters,page,user?.user_id]),signal=>{
    const params=new URLSearchParams({...filters,term:item.term,polarity:item.polarity,limit:'10',offset:String(page*10)})
    return read(`/festivals/${encodeURIComponent(festivalId)}/terms/reviews?${params}`,signal)
  })
  const result=query.data,error=query.error
  const close=()=>{if(timer.current)return;setClosing(true);timer.current=setTimeout(onClose,window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:220)}
  const returnParams=new URLSearchParams(window.location.search)
  returnParams.set('term_evidence',JSON.stringify({festivalId,item,filters}))
  const returnTo=window.location.pathname+'?'+returnParams+'#analysis-expressions'
  return <><dialog ref={ref} className={`scr02-modal scr02-sheet fv-term-sheet${closing?' is-closing':''}`} aria-label="감성 표현 후기 근거" onCancel={e=>{e.preventDefault();close()}} onClose={onClose}>
    <header><h2>‘{item.term}’ 후기 근거</h2><button onClick={close} aria-label="닫기">×</button></header>
    <p className="term-context">{item.polarity} 표현 · {filters.category_id ? '선택한 운영 항목' : '전체 운영 항목'} · {filters.source || '전체 채널'}</p>
    <p className="term-note">표현의 극성과 문장 전체의 감성은 다를 수 있습니다. 색칠된 표현과 문맥을 함께 확인하세요.</p>
    {error && !result?<p role="alert">{error}<button onClick={()=>query.reload()}>다시 시도</button></p>:!result?<p role="status">후기 근거를 불러오는 중입니다.</p>:<DataRefreshFrame pending={query.pending} error={error} onRetry={query.reload}>
      <ReviewPageStatus total={result.total} page={Math.floor((result.offset || 0) / 10) + 1} shown={result.data.length} limited={result.review_limited || !user || isFreePlan(user)} />
      {((!user&&result.guest_limited)||(isFreePlan(user)&&result.total>10))&&<div className="review-access-inline"><button type="button" onClick={()=>setInvitation(true)}>{user?'이용 범위 알아보기 →':'후기 더보기 →'}</button></div>}
      {result.data.map(row=><article className="scr02-panel-review" key={row.review_id}><header><span>{row.source} · {row.review_id}</span><span className="scr02-risk">{row.sentiment}</span></header><blockquote><ReviewHighlight text={row.content} highlights={row.highlights}/></blockquote><footer>{row.created_at || '작성일 미상'} · {row.category_name} / {row.tag_name || '태그 미분류'} <CopyCitation review={row} festivalName={result.festival?.name} /></footer></article>)}
      {!result.total&&<p>연결된 후기가 없습니다.</p>}
      {result.authenticated&&!result.review_limited&&!isFreePlan(user)&&result.total>10&&<nav className="evidence-pages" aria-label="표현 후기 페이지"><button disabled={!page} onClick={()=>setPage(page-1)}>이전</button><span>{page+1} / {Math.ceil(result.total/10)}</span><button disabled={(page+1)*10>=result.total} onClick={()=>setPage(page+1)}>다음</button></nav>}

    </DataRefreshFrame>}
  </dialog>{invitation&&<WorkspaceInvitation variant={isFreePlan(user)?"upgrade":"reviews"} onViewPlans={()=>navigate('/?screen=SCR_08')} onClose={()=>setInvitation(false)} onAuthenticate={mode=>navigate(authUrl(mode,returnTo))}/>}</>
}
export default function SentimentCloud({festivalId,categories,channel}) {
  const [category,setCategory]=useState(''),[polarity,setPolarity]=useState('전체'),[selected,setSelected]=useState(()=>{try{const saved=JSON.parse(new URLSearchParams(window.location.search).get('term_evidence')||'null');return saved?.festivalId===festivalId?saved.item:null}catch{return null}})
  const query=useRetainedQuery(JSON.stringify([festivalId,category,channel]),signal=>{
    const params=new URLSearchParams({limit:'200'})
    if(category)params.set('category_id',category)
    if(channel!=='전체')params.set('source',channel)
    return read(`/festivals/${encodeURIComponent(festivalId)}/terms?${params}`,signal)
  })
  const result=query.data,error=query.error
  const items=(result?.data || []).filter(item=>polarity==='전체'||item.polarity===polarity).slice(0,20)
  let restoredFilters=null
  try{const saved=JSON.parse(new URLSearchParams(window.location.search).get('term_evidence')||'null');if(saved?.festivalId===festivalId&&selected?.term===saved.item?.term)restoredFilters=saved.filters}catch{}
  const filters=restoredFilters||{...(category?{category_id:category}:{}),...(channel!=='전체'?{source:channel}:{})}
  return <section className="fv-sentiment-cloud" aria-labelledby="cloud-title">
    <header><div><span className="cloud-kicker">방문객의 표현에서 근거 찾기</span><h2 id="cloud-title">실제 후기에서 찾은 감성 표현</h2><p>표현을 누르면 연결된 후기와 감성 분석 근거를 확인할 수 있습니다.</p></div></header>
    <div className="cloud-toolbar"><div className="cloud-filter-controls"><label>운영 항목<select aria-label="감성 표현 운영 항목" value={category} onChange={e=>setCategory(e.target.value)}><option value="">전체 항목</option>{categories.map(c=><option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}</select></label><div role="group" aria-label="표현 극성">{['전체','긍정','부정'].map(value=><button key={value} aria-pressed={polarity===value} onClick={()=>{setPolarity(value);setSelected(null)}}>{value}</button>)}</div></div><span>현재 채널: {channel} · 파란색 긍정 / 주황색 부정</span></div>
    {error && !result?<p role="alert">{error} <button onClick={()=>query.reload()}>다시 시도</button></p>:!result?<p role="status" className="cloud-empty">감성 표현을 분석하는 중입니다.</p>:!items.length?<p className="cloud-empty">선택한 조건에서 확인된 감성 표현이 없습니다.</p>:<DataRefreshFrame pending={query.pending} error={error} onRetry={query.reload}><div className="cloud-layout">
      <CollageWords items={items} onSelect={setSelected} />
      <div className="cloud-ranking"><h3>많이 등장한 표현</h3><ol>{items.slice(0,5).map(item=><li key={`${item.term}-${item.polarity}-${item.rule}`}><button onClick={()=>setSelected(item)}><span>{item.term}<small>{item.polarity}</small></span><strong>{item.sentence_count}<small>문장</small></strong></button></li>)}</ol></div>
    </div></DataRefreshFrame>}
    <p className="cloud-footnote">표현이 등장한 문장 수가 많을수록 글자가 크게 표시됩니다. 상위 20개 표현을 표시하며 동일 표현은 문장당 1회 집계합니다. 부정 반전 표현은 긍정으로 구분합니다.{result&&` 분석 대상 ${result.meta.total_reviews_analyzed}문장 · ${result.meta.lexicon_version}`}</p>
    {selected&&!query.pending&&!error&&<TermEvidence festivalId={festivalId} item={selected} filters={filters} onClose={()=>setSelected(null)}/>}
  </section>
}
