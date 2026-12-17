import ReviewPageStatus from './ReviewPageStatus'
import { isFreePlan } from '../services/planAccess'
import useRetainedQuery from '../services/useRetainedQuery'
import DataRefreshFrame from '../components/DataRefreshFrame'
import { useEffect, useRef, useState } from 'react'
import { getAuthToken, useAuth } from '../services/auth'
import { useContextTasks, contextTaskId } from '../services/contextTasks'
import ReviewHighlight from './ReviewHighlight'
import CopyCitation from './CopyCitation'
import WorkspaceInvitation from './WorkspaceInvitation'
import { useNavigate } from 'react-router'
import { authUrl } from '../utils/authNavigation'

export default function GlobalTimingEvidence({selection,onClose}) {
  const ref=useRef(null),timer=useRef(null)
  const [closing,setClosing]=useState(false),[page,setPage]=useState(0),[notice,setNotice]=useState('')
  const {tasks,save,loading:taskLoading,error:taskLoadError}=useContextTasks()
  const {user}=useAuth()
  const navigate=useNavigate()
  const [invitation,setInvitation]=useState(false)
  const returnParams=new URLSearchParams(window.location.search)
  returnParams.set('timing_evidence',JSON.stringify(selection))
  const returnTo=window.location.pathname+'?'+returnParams+'#analysis-timing'
  const scope=selection.scope,id=contextTaskId(scope),saved=tasks.some(task=>task.id===id)
  useEffect(()=>{ref.current.showModal();return()=>clearTimeout(timer.current)},[])
  const query=useRetainedQuery(JSON.stringify([scope,page,getAuthToken()]),async signal=>{
    const token=getAuthToken(),params=new URLSearchParams({...scope,offset:String(page*10)})
    const response=await fetch(`/api/analytics/timing/reviews?${params}`,{signal,headers:token?{Authorization:`Bearer ${token}`}:{}})
    const body=await response.json();if(!response.ok||!body.ok)throw new Error(body.error||'후기를 불러오지 못했습니다.');return body
  })
  const result=query.data,error=query.error
  const close=()=>{if(timer.current)return;setClosing(true);timer.current=setTimeout(onClose,window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:220)}
  const add=async()=>{try{await save({id,scope,title:`${selection.label} ${scope.kind==='month'?'작성 시기':'환경 언급'} 검토`,categoryName:selection.categoryName||'전체 운영 항목',total:result?.total || selection.total,negative:selection.negative,capturedAt:new Date().toISOString()});setNotice('공통 기획 검토 과제로 담았어요. 내 축제 작업실에서도 확인할 수 있습니다.')}catch{setNotice('서버에 저장하지 못했습니다. 연결을 확인하고 다시 시도해 주세요.')}}
  return <><dialog ref={ref} className={`scr02-modal scr02-sheet${closing?' is-closing':''}`} aria-label="전체 축제 시기·환경 후기" onCancel={e=>{e.preventDefault();close()}} onClose={onClose}>
    <header><h2>{selection.label} · 전체 축제 근거</h2><button aria-label="닫기" onClick={close}>×</button></header>
    <p className="timing-footnote">전체 실제 축제 · {selection.categoryName||'전체 운영 항목'} · {scope.year?`${scope.year}년 작성`:'전체 작성 연도'}</p>
    <button className="timing-save-task" onClick={add} disabled={!result||saved||query.pending||!!error||taskLoading||!!taskLoadError}>{saved?'✓ 담은 공통 기획 과제':'＋ 공통 기획 과제로 담기'}</button>
    <p role="status">{notice || taskLoadError}</p>
    {error && !result?<p role="alert">{error}<button onClick={()=>query.reload()}>다시 시도</button></p>:!result?<p role="status">관련 후기를 불러오는 중입니다.</p>:<DataRefreshFrame pending={query.pending} error={error} onRetry={query.reload}>
      <ReviewPageStatus total={result.total} page={Math.floor((result.offset || 0) / 10) + 1} shown={result.data.length} limited={result.review_limited || !user || isFreePlan(user)} />
      {((!user&&result.guest_limited)||(isFreePlan(user)&&result.total>10))&&<div className="review-access-inline"><button type="button" onClick={()=>setInvitation(true)}>{user?'이용 범위 알아보기 →':'후기 더보기 →'}</button></div>}
      {result.data.map(row=><article className="scr02-panel-review" key={row.review_id}><header><span>{row.festival_name} · {row.source}</span><span className="scr02-risk">{row.sentiment}</span></header><blockquote><ReviewHighlight text={row.content} highlights={row.highlights}/></blockquote><footer>{row.created_at||'작성일 미상'} · {row.category_name} / {row.tag_name||'태그 미분류'} <CopyCitation review={row} /></footer></article>)}
      {!result.total&&<p>연결된 후기가 없습니다.</p>}
      {result.authenticated&&!result.review_limited&&!isFreePlan(user)&&result.total>10&&<nav className="evidence-pages" aria-label="전체 축제 근거 페이지"><button disabled={!page} onClick={()=>setPage(page-1)}>이전</button><span>{page+1} / {Math.ceil(result.total/10)}</span><button disabled={(page+1)*10>=result.total} onClick={()=>setPage(page+1)}>다음</button></nav>}

    </DataRefreshFrame>}
    <p className="timing-footnote">이 과제는 여러 축제에서 찾은 기획 참고 자료입니다. 특정 축제의 확정된 문제나 프로젝트의 자동 초안 근거로 등록되지 않습니다.</p>
  </dialog>{invitation&&<WorkspaceInvitation variant={isFreePlan(user)?"upgrade":"reviews"} onViewPlans={()=>navigate('/?screen=SCR_08')} onClose={()=>setInvitation(false)} onAuthenticate={mode=>navigate(authUrl(mode,returnTo))}/>}</>
}
