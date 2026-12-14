import useRetainedQuery from '../services/useRetainedQuery'
import DataRefreshFrame from '../components/DataRefreshFrame'
import GlobalTimingEvidence from './GlobalTimingEvidence'
import ContextTaskList from './ContextTaskList'
import { useState } from 'react'
import { getApi } from '../services/api'
import { bubbleDiameter } from '../utils/timingBubbles'
import { isSmallSample, SMALL_SAMPLE_LABEL, SMALL_SAMPLE_THRESHOLD } from '../utils/sampleSize'
import './TimingBubbles.css'

const groups=[['weather','날씨'],['time_of_day','시간대'],['day_type','요일·연휴']]
export default function TimingBubbles() {
  const [tab,setTab]=useState('time'),[group,setGroup]=useState('weather'),[category,setCategory]=useState(''),[year,setYear]=useState('')
  const [selected,setSelected]=useState(()=>{try{const value=JSON.parse(new URLSearchParams(window.location.search).get('timing_evidence')||'null');return value?.scope&&value?.label?value:null}catch{return null}})
  const query=useRetainedQuery(JSON.stringify([category,year]),signal=>{
    const params=new URLSearchParams()
    if(category)params.set('category_id',category)
    if(year)params.set('year',year)
    return getApi(`/analytics/timing?${params}`,signal)
  })
  const result=query.data,error=query.error
  const categories=result?.categories || []
  const years=result?.years || []
  const points=result?(tab==='time'?result.monthly:result.context_signals[group] || []):[]
  const maximum=Math.max(1,...points.map(row=>row.total))
  const open=row=>setSelected({scope:{kind:tab==='time'?'month':group,value:tab==='time'?String(row.month):row.label,...(category?{category_id:category}:{}),...(year?{year}:{})},label:row.label,total:row.total,negative:row.negative,categoryName:categories.find(item=>item.category_id===category)?.category_name || '전체 운영 항목'})
  const suffix=tab==='time'?'월별 후기 작성 시기':'본문에서 추출한 환경 조건'
  return <section className="fv-timing-bubbles" aria-labelledby="timing-title">
    <header><span className="timing-kicker">행사 조건에 맞는 근거 탐색</span><h2 id="timing-title">전체 축제 시기·환경별 반응 분포</h2><p>시기와 환경 언급에 따라 반응을 비교하고, 원을 눌러 실제 후기 문장을 확인하세요.</p></header>
    <div className="timing-independent-note"><strong>전체 실제 축제 통합 분석</strong><p>위에서 선택한 축제·채널과 독립적으로, 등록된 모든 실제 축제의 후기를 합산합니다. 가상 축제는 포함하지 않습니다. 아래 조건으로 범위를 직접 선택하고 공통 기획 검토 과제로 담을 수 있습니다.</p></div>
    <div className="timing-controls"><div className="timing-tabs" role="group" aria-label="분포 기준"><button aria-pressed={tab==='time'} onClick={()=>setTab('time')}>시기별</button><button aria-pressed={tab==='environment'} onClick={()=>setTab('environment')}>환경별</button></div>
      <label>운영 항목<select value={category} onChange={e=>setCategory(e.target.value)}><option value="">전체 항목</option>{categories.map(row=><option key={row.category_id} value={row.category_id}>{row.category_name}</option>)}</select></label>
      <label>작성 연도<select value={year} onChange={e=>setYear(e.target.value)}><option value="">전체 연도 합산</option>{years.map(value=><option key={value} value={value}>{value}년</option>)}</select></label>
    </div>
    {tab==='environment'&&<div className="timing-subtabs" role="group" aria-label="환경 종류">{groups.map(([key,label])=><button key={key} aria-pressed={group===key} onClick={()=>setGroup(key)}>{label}</button>)}</div>}
    <div className="timing-caption"><span>{suffix} · 전체 실제 축제 · 전체 채널</span><span>원 면적 = 문장 수 · 높이 = 부정 비율 · {SMALL_SAMPLE_THRESHOLD}문장 미만은 흐리게</span></div>
    {error && !result?<p role="alert">{error} <button onClick={()=>query.reload()}>다시 시도</button></p>:!result?<p className="timing-empty" role="status">시기·환경 분석을 불러오는 중입니다.</p>:<DataRefreshFrame pending={query.pending} error={error} onRetry={query.reload}>
      <div className="timing-scroll"><div className={`timing-canvas ${tab==='time'?'is-monthly':''}`}>
        <span className="timing-y-label">부정 비율 (%)</span>
        <div className={`timing-plot ${tab==='time'?'has-seasons':''}`}>
          {tab==='time'&&<div className="timing-seasons" aria-hidden="true"><span>겨울</span><span>봄</span><span>여름</span><span>가을</span><span>겨울</span></div>}
          {[0,25,50,75,100].map(value=><div className={`timing-grid${value===50?' is-half':''}`} key={value} style={{top:`${14+72*(1-value/100)}%`}}><span>{value}%</span></div>)}
          {points.map((row,index)=>{
            const x=(index+.5)/points.length*100,y=14+72*(1-row.negative_pct/100)
            return <div key={row.label}>
              {row.total>0?<button className="timing-point" style={{left:`${x}%`,top:`${y}%`}} aria-label={`${row.label}, ${row.total}문장, 부정 ${row.negative_pct.toFixed(1)}퍼센트${isSmallSample(row.total) ? `, ${SMALL_SAMPLE_LABEL}` : ''}. 후기 근거 보기`} onClick={()=>open(row)}>
                <span className={`timing-bubble${row.negative_pct>50?' is-negative':''}${isSmallSample(row.total)?' is-small-sample':''}`} style={{width:bubbleDiameter(row.total,maximum),height:bubbleDiameter(row.total,maximum)}}/>
                <span className="timing-tooltip" aria-hidden="true" style={{...(row.negative_pct>65?{top:42,bottom:'auto'}:{}),...(index===0?{left:0,transform:'none'}:index===points.length-1?{left:'auto',right:0,transform:'none'}:{})}}><strong>{row.label}</strong><span>전체 {row.total.toLocaleString()}문장 · 부정 {row.negative}문장{isSmallSample(row.total) ? ` · ${SMALL_SAMPLE_LABEL}` : ''}</span><span>부정 비율 {row.negative_pct.toFixed(1)}% · {row.festival_count}개 축제</span></span>
              </button>:<span className="timing-no-data" style={{left:`${x}%`}}>자료 없음</span>}
              <span className="timing-x-tick" style={{left:`${x}%`}}>{row.label}</span>
            </div>
          })}
        </div><span className="timing-x-label">{tab==='time'?'후기 작성 월':'후기에서 언급된 조건'}</span>
      </div></div>
      {!points.some(row=>row.total)&&<p className="timing-empty">선택한 조건에 해당하는 분석 문장이 없습니다.</p>}
      <div className="timing-accessible-list" aria-label="분포 수치 목록">{points.filter(row=>row.total).map(row=><button key={row.label} className={isSmallSample(row.total)?'is-small-sample':undefined} onClick={()=>open(row)}><strong>{row.label}</strong><span>{row.total}문장 · 부정 {row.negative_pct.toFixed(1)}%{isSmallSample(row.total) ? ` · ${SMALL_SAMPLE_LABEL}` : ''}</span></button>)}</div>
    </DataRefreshFrame>}
    <ContextTaskList />
    {selected&&<GlobalTimingEvidence selection={selected} onClose={()=>setSelected(null)}/>}
  </section>
}


