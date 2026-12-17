import { useState } from 'react'
import { useContextTasks } from '../services/contextTasks'
import GlobalTimingEvidence from './GlobalTimingEvidence'
import './TimingBubbles.css'

export default function ContextTaskList() {
  const {tasks,remove,loading,error:loadError}=useContextTasks(),[selected,setSelected]=useState(null),[error,setError]=useState('')
  if(!tasks.length)return loadError ? <p role="alert">계정에 저장한 과제를 불러오지 못했습니다. {loadError}</p> : loading ? <p role="status">계정에 저장한 과제를 불러오는 중입니다.</p> : null
  return <section className="timing-task-library" aria-label="담은 공통 기획 검토 과제"><h2>담은 공통 기획 검토 과제 <span>{tasks.length}</span></h2>
    <p>시기·환경 분석에서 담은 전체 실제 축제의 참고 근거입니다. 로그인한 계정에 저장되며, 축제별 프로젝트 과제와 구분됩니다.</p>
    {(error||loadError)&&<p role="alert">{error||loadError}</p>}
    <ul>{tasks.map(task=><li key={task.id}><div><strong>{task.title}</strong><p>{task.categoryName} · {task.scope.year||'전체 연도'} · 저장 당시 {task.total}문장</p></div><div><button onClick={()=>setSelected({scope:task.scope,label:task.title,categoryName:task.categoryName,total:task.total,negative:task.negative})}>근거 다시 보기</button><button onClick={async()=>{try{await remove(task.id)}catch{setError('삭제하지 못했습니다.')}}}>담기 해제</button></div></li>)}</ul>
    {selected&&<GlobalTimingEvidence selection={selected} onClose={()=>setSelected(null)}/>}
  </section>
}
