import ErrorState from '../components/ErrorState'
import AnalysisHelp from '../components/AnalysisHelp'
import { useAuth } from '../services/auth'
import useRetainedQuery from '../services/useRetainedQuery'
import DataRefreshFrame from '../components/DataRefreshFrame'
import LiveEvidence from '../components/LiveEvidence'
import TimingBubbles from '../components/TimingBubbles'
import SentimentCloud from '../components/SentimentCloud'
import AnalysisSectionNav from '../components/AnalysisSectionNav'


import { useNavigate } from 'react-router'
import { useEffect, useRef, useState } from 'react'
import AnalysisSummary from '../components/AnalysisSummary'
import OperationsAnalysis from '../components/OperationsAnalysis'
import defaults from '../data/operationsData'
import { getApi } from '../services/api'
import { loadFestivalAnalysis, operationsView } from '../services/festivalAnalysis'
import '../components/AnalysisHeader.css'
import './AnalysisPageTop.css'

export default function AnalysisPage({ openRequest }) {
  const navigate = useNavigate()
  const {user}=useAuth()
  const [festivals,setFestivals]=useState([])
  const [festival_id,setFestivalId]=useState(new URLSearchParams(window.location.search).get('festival_id') || '')
  const [error,setError]=useState('')
  const [retry,setRetry]=useState(0)
  const [channel,setChannel]=useState('전체')
  const [saved,setSaved]=useState([])
  const [evidence,setEvidence]=useState(() => {try {return JSON.parse(new URLSearchParams(window.location.search).get('evidence'))}catch{return null}})
  const [panel,setPanel]=useState(null)
  const dialog=useRef(null)
  useEffect(()=>{const controller=new AbortController();getApi('/festivals',controller.signal).then(body=>{setFestivals(body.data);setFestivalId(previous=>body.data.some(item=>item.festival_id===previous)?previous:body.data[0]?.festival_id||'')}).catch(e=>{if(e.name!=='AbortError')setError(e)});return()=>controller.abort()},[retry])
  const analysisQuery=useRetainedQuery(festival_id ? JSON.stringify([festival_id,retry,user?.user_id || null]) : null,async signal=>({...await loadFestivalAnalysis(festival_id,signal),festivalId:festival_id}))
  const loaded=analysisQuery.data
  const displayFestivalId=loaded?.festivalId || festival_id

  useEffect(()=>{if(openRequest?.type)setPanel(openRequest.type)},[openRequest])
  useEffect(()=>{if(panel && dialog.current&&!dialog.current.open)dialog.current.showModal()},[panel])
  const festival=festivals.find(item=>item.festival_id===festival_id)
  const data=loaded?operationsView(defaults,loaded.summary,loaded.reviews,loaded.guest_limited):null
  const choose=id=>{setFestivalId(id);setEvidence(null);setChannel('전체');const url=new URL(window.location.href);url.searchParams.set('festival_id',id);url.searchParams.delete('evidence');navigate(url.pathname + url.search + url.hash, { replace: true })}
  return <div className="fv-analysis-stack">
    <div className="fv-analysis-header"><div className="app"><div className="main-head">
      <div className="page-heading"><div><h1>축제 분석</h1><p className="page-description">방문객 후기에서 운영 문제를 발견하고 개선 과제로 연결하세요.</p></div><button className="button task-shortcut" onClick={()=>setPanel('tasks')}>저장한 개선 과제 <b className="task-count">{saved.length}</b></button></div>
      <div className="filterbar"><div className="filter-fields"><label className="select-field"><span>축제</span><select value={festival_id} onChange={e=>choose(e.target.value)} disabled={!festivals.length}>{['실제','가상'].map(type=><optgroup label={`${type} 축제`} key={type}>{festivals.filter(item=>item.data_type===type).map(item=><option key={item.festival_id} value={item.festival_id}>{item.name}</option>)}</optgroup>)}</select></label><label className="select-field"><span>분석 기간</span><select value="all" disabled><option value="all">{festival?.analysis_period || '전체 기간'}</option></select></label></div>{festival&&<span className="demo-badge">{festival.data_type} 축제</span>}</div>
      {loaded&&<div className="scr02-channel-filter" role="group" aria-label="후기 채널 선택">{['전체',...loaded.available_sources].map(source=><button className={`scr02-channel-chip${channel===source?' active':''}`} type="button" key={source} aria-pressed={channel===source} onClick={()=>setChannel(source)}>{source}<span>{source==='전체'?loaded.summary.overall.total:(loaded.summary.sources?.find(row=>row.source===source)?.total ?? loaded.reviews.filter(row=>row.source===source).length)}</span></button>)}</div>}
      <p className="scr02-channel-note">요약과 차트는 등록된 자료 기준입니다. 채널 선택은 감성 표현과 후기 근거에 적용됩니다. 하단 시기·환경 분석은 전체 실제 축제 기준입니다.</p>{festival?.name === '담양대나무축제' && loaded?.summary.overall.total === 148 && loaded?.summary.overall.negative === 148 && <p className="scr02-channel-note" role="note">현재 담양 자료는 부정으로 선별된 148문장입니다. 표시 비율은 등록된 자료 내 비율이며, 축제 전체 후기의 부정 비율을 의미하지 않습니다.</p>}
    </div></div></div>
    {(error || analysisQuery.error) && !loaded ? <ErrorState compact error={error || analysisQuery.cause || analysisQuery.error} onRetry={()=>{setError('');setRetry(value=>value+1)}} /> : !loaded ? <p role="status">분석 자료를 불러오는 중입니다.</p> : <DataRefreshFrame pending={analysisQuery.pending} error={analysisQuery.error} onRetry={analysisQuery.reload}>
      <AnalysisSectionNav />
      <div id="analysis-summary" className="fv-analysis-section">
      <AnalysisSummary data={{totalCount:loaded.summary.overall.total,mentionCount:loaded.summary.categories.reduce((sum,row)=>sum+row.total,0),negativeCount:loaded.summary.overall.negative,positiveCount:loaded.summary.overall.positive,showPositive:true}} />
      </div>
      <div id="analysis-tasks" className="fv-analysis-section">
      <OperationsAnalysis festival_id={displayFestivalId} key={`${user?.user_id || 'guest'}:${displayFestivalId}`} storageKey={`festaview-issues-${displayFestivalId}`} data={data} channel={channel} onSavedChange={setSaved} onOpenEvidence={setEvidence} />
      </div>
      <div id="analysis-expressions" className="fv-analysis-section">
        <SentimentCloud festivalId={displayFestivalId} categories={loaded.summary.categories} channel={channel} />
      </div>
      {evidence&&<LiveEvidence reviews={loaded.reviews} initial={evidence} festival_id={displayFestivalId} onClose={()=>setEvidence(null)} />}
    </DataRefreshFrame>}
    <div id="analysis-timing" className="fv-analysis-section"><TimingBubbles /></div>
    <dialog ref={dialog} className="analysis-top-dialog" onClose={()=>setPanel(null)} onCancel={event=>{event.preventDefault();dialog.current.close();setPanel(null)}} aria-label={panel==='tasks'?'저장한 개선 과제':'축제 분석 도움말'}><h2>{panel==='tasks'?'저장한 개선 과제':'축제 분석 도움말'}</h2>{panel==='tasks'?<><ul>{saved.map(value=><li key={value}>{value.replace('|',' · ')}</li>)}</ul>{!saved.length&&<p>아직 저장한 개선 과제가 없습니다.</p>}<p>이 과제 목록은 로그인한 계정에 저장되어 다른 기기에서도 확인할 수 있습니다.</p></>:<AnalysisHelp />}<button onClick={()=>{dialog.current.close();setPanel(null)}}>확인</button></dialog>
  </div>
}
