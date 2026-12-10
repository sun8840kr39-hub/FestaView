import React, { useEffect, useRef, useState } from 'react'
import AnalysisHeader from '../components/AnalysisHeader'
import AnalysisSummary from '../components/AnalysisSummary'
import OperationsAnalysis from '../components/OperationsAnalysis'
import defaults from '../data/operationsData'
import { withChannelSamples, collectionChannels } from '../data/channelSamples'
import { EvidencePanel } from '../components/Scr02Overlays'
import { headerData } from '../data/analysisTopData'
import './AnalysisPageTop.css'

const analysisData = withChannelSamples(defaults)
const allSamples = analysisData.issues.flatMap(issue => issue.reviews)
const channelCounts = ['전체', ...collectionChannels].map(name => ({ name, count: allSamples.filter(review => name === '전체' || review.source === name).length }))

export default function AnalysisPage({ openRequest }) {
  const [festival, setFestival] = useState(headerData.festivals[0]?.name || '')
  const [period, setPeriod] = useState(headerData.periods[0]?.periodValue || '')
  const [saved, setSaved] = useState([])
  const [channel, setChannel] = useState('전체')
  const [evidenceContext, setEvidenceContext] = useState(() => {
    try { const value = JSON.parse(new URLSearchParams(window.location.search).get('evidence')); return value && typeof value.topic === 'string' && typeof value.tag === 'string' && typeof value.channel === 'string' ? value : null } catch { return null }
  })
  const [panelState, setPanelState] = useState({ type: null, request: null })
  const panel = panelState.request === openRequest ? panelState.type : (openRequest?.type ?? null)
  const setPanel = type => setPanelState({ type, request: openRequest })
  const dialogRef = useRef(null)

  useEffect(() => {
    if (panel && dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal()
  }, [panel])
  const closePanel = () => { dialogRef.current?.close(); setPanel(null) }

  return (
    <div className="fv-analysis-stack">
      <AnalysisHeader festival={festival} period={period} onFestivalChange={setFestival} onPeriodChange={setPeriod} taskCount={saved.length} onOpenTasks={() => setPanel('tasks')} channel={channel} onChannelChange={setChannel} channelCounts={channelCounts} />
      {period !== headerData.periods[0]?.periodValue && <p className="period-demo-note" role="status">기간 선택은 데모입니다. 현재는 제공된 전체 기간의 집계와 후기를 표시합니다.</p>}
      <AnalysisSummary />
      <OperationsAnalysis data={analysisData} channel={channel} onSavedChange={setSaved} onOpenEvidence={setEvidenceContext} />
      {evidenceContext && <EvidencePanel data={analysisData} initial={evidenceContext} onClose={() => setEvidenceContext(null)} />}
      <dialog className="analysis-top-dialog" ref={dialogRef} aria-labelledby="analysis-top-dialog-title" onClose={() => setPanel(null)} onCancel={event => { event.preventDefault(); closePanel() }}>
        <h2 id="analysis-top-dialog-title">{panel === 'tasks' ? '저장한 개선 과제' : '이용 가이드'}</h2>
        {panel === 'tasks' ? <>{saved.length ? <ul>{saved.map(key => <li key={key}>{key.replace('|', ' · ')}</li>)}</ul> : <p>아직 저장한 개선 과제가 없어요. 아래 분석에서 문제를 선택하고 ‘개선 과제로 추가’를 눌러 주세요.</p>}<p className="dialog-note">현재 브라우저에 저장한 과제 목록입니다. 작업실 페이지는 별도로 연결할 예정입니다.</p></> : <p>운영 항목이나 차트를 선택하고, 세부 문제의 후기 근거를 확인한 뒤 개선 과제로 저장하세요.</p>}
        <button type="button" onClick={closePanel}>확인</button>
      </dialog>
    </div>
  )
}
