import { useEffect, useRef, useState } from 'react'
import { getAuthToken } from '../services/auth'
import { useContextTasks, contextTaskId } from '../services/contextTasks'
import ReviewHighlight from './ReviewHighlight'
import AppLink from '../utils/AppLink'
import { authUrl } from '../utils/authNavigation'

export default function GlobalTimingEvidence({selection,onClose}) {
  const ref=useRef(null),timer=useRef(null)
  const [closing,setClosing]=useState(false),[page,setPage]=useState(0),[result,setResult]=useState(null),[error,setError]=useState(''),[retry,setRetry]=useState(0),[notice,setNotice]=useState('')
  const {tasks,save}=useContextTasks()
  const scope=selection.scope,id=contextTaskId(scope),saved=tasks.some(task=>task.id===id)
  useEffect(()=>{ref.current.showModal();return()=>clearTimeout(timer.current)},[])
  useEffect(()=>{
    const controller=new AbortController();setError('');setResult(null)
    const token=getAuthToken(),params=new URLSearchParams({...scope,offset:String(page*10)})
    fetch(`/api/analytics/timing/reviews?${params}`,{signal:controller.signal,headers:token?{Authorization:`Bearer ${token}`}:{}}).then(async response=>{
      const body=await response.json();if(!response.ok||!body.ok)throw new Error(body.error||'후기를 불러오지 못했습니다.');setResult(body)
    }).catch(e=>{if(e.name!=='AbortError')setError(e.message)})
    return()=>controller.abort()
  },[scope,page,retry])
  const close=()=>{if(timer.current)return;setClosing(true);timer.current=setTimeout(onClose,window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:220)}
  const add=()=>{try{save({id,scope,title:`${selection.label} ${scope.kind==='month'?'작성 시기':'환경 언급'} 검토`,categoryName:selection.categoryName||'전체 운영 항목',total:result?.total || selection.total,negative:selection.negative,capturedAt:new Date().toISOString()});setNotice('공통 기획 검토 과제로 담았어요. 내 축제 작업실에서도 확인할 수 있습니다.')}catch{setNotice('브라우저 저장소를 사용할 수 없어 저장하지 못했습니다.')}}
  return <dialog ref={ref} className={`scr02-modal scr02-sheet${closing?' is-closing':''}`} aria-label="전체 축제 시기·환경 후기" onCancel={e=>{e.preventDefault();close()}} onClose={onClose}>
    <header><h2>{selection.label} · 전체 축제 근거</h2><button aria-label="닫기" onClick={close}>×</button></header>
    <p className="timing-footnote">전체 실제 축제 · {selection.categoryName||'전체 운영 항목'} · {scope.year?`${scope.year}년 작성`:'전체 작성 연도'}</p>
    <button className="timing-save-task" onClick={add} disabled={!result||saved}>{saved?'✓ 담은 공통 기획 과제':'＋ 공통 기획 과제로 담기'}</button>
    <p role="status">{notice}</p>
    {error?<p role="alert">{error}<button onClick={()=>setRetry(v=>v+1)}>다시 시도</button></p>:!result?<p role="status">관련 후기를 불러오는 중입니다.</p>:<>
      <p aria-live="polite">전체 {result.total}문장 중 {result.data.length}문장 표시</p>
      {result.data.map(row=><article className="scr02-panel-review" key={row.review_id}><header><span>{row.festival_name} · {row.source}</span><span className="scr02-risk">{row.sentiment}</span></header><blockquote><ReviewHighlight text={row.content} highlights={row.highlights}/></blockquote><footer>{row.created_at||'작성일 미상'} · {row.category_name} / {row.tag_name||'태그 미분류'}</footer></article>)}
      {!result.total&&<p>연결된 후기가 없습니다.</p>}
      {result.authenticated&&result.total>10&&<nav className="evidence-pages" aria-label="전체 축제 근거 페이지"><button disabled={!page} onClick={()=>setPage(page-1)}>이전</button><span>{page+1} / {Math.ceil(result.total/10)}</span><button disabled={(page+1)*10>=result.total} onClick={()=>setPage(page+1)}>다음</button></nav>}
      {result.guest_limited&&<p>더 보려면 <AppLink href={authUrl('login','/?screen=SCR_02#analysis-timing')}>로그인</AppLink>해 주세요.</p>}
    </>}
    <p className="timing-footnote">이 과제는 여러 축제에서 찾은 기획 참고 자료입니다. 특정 축제의 확정된 문제나 프로젝트의 자동 초안 근거로 등록되지 않습니다.</p>
  </dialog>
}
