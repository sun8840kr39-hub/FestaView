import { useEffect, useState } from 'react'
const sections=[['analysis-summary','분석 요약'],['analysis-tasks','개선 과제'],['analysis-expressions','감성 표현'],['analysis-timing','전체 시기·환경']]
export default function AnalysisSectionNav() {
  const [active,setActive]=useState('analysis-summary')
  useEffect(()=>{
    const update=()=>{let current=sections[0][0];for(const [id] of sections){if(document.getElementById(id)?.getBoundingClientRect().top<=160)current=id}setActive(current)}
    window.addEventListener('scroll',update,{passive:true});update()
    return()=>window.removeEventListener('scroll',update)
  },[])
  return <nav className="analysis-section-nav" aria-label="분석 섹션 이동">{sections.map(([id,label])=><a key={id} href={`#${id}`} aria-current={active===id?'location':undefined} onClick={e=>{e.preventDefault();setActive(id);document.getElementById(id)?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});window.history.replaceState(null,'',window.location.pathname+window.location.search+'#'+id)}}>{label}</a>)}</nav>
}
