import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router'
import { lockBodyScroll } from '../utils/bodyScrollLock'
import './AnalysisCriteria.css'

const CriteriaContext = createContext(null)
export const useAnalysisCriteria = () => useContext(CriteriaContext)
export function AnalysisCriteriaProvider({ children }) {
  const [open,setOpen]=useState(false)
  const location=useLocation()
  useEffect(()=>setOpen(false),[location.key])
  return <CriteriaContext.Provider value={()=>setOpen(true)}>{children}{open&&<AnalysisCriteria onClose={()=>setOpen(false)}/>}</CriteriaContext.Provider>
}
function AnalysisCriteria({onClose}) {
  const ref=useRef(null)
  useEffect(()=>{
    const opener=document.activeElement,unlock=lockBodyScroll()
    ref.current.showModal()
    return()=>{unlock();if(opener?.isConnected)opener.focus({preventScroll:true})}
  },[])
  return createPortal(<dialog ref={ref} className="fv-analysis-criteria" aria-labelledby="criteria-title" aria-describedby="criteria-description" onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===ref.current)onClose()}}>
    <div className="criteria-inner">
      <header><span className="criteria-kicker">분석 기준</span><button type="button" autoFocus aria-label="분석 기준 닫기" onClick={onClose}>×</button></header>
      <h2 id="criteria-title">감성 점수는 이렇게 계산해요</h2>
      <p id="criteria-description">표현별 점수를 합산하고, 문맥 예외를 반영해 분류해요.</p>
      <div className="criteria-example"><p>“안내는 <mark className="positive">친절</mark>했지만 주차장이 <mark className="negative">혼잡</mark>했어요.”</p><span>설명용 예시</span></div>
      <div className="criteria-bar-chart">
        <svg viewBox="0 0 900 380" role="img" aria-labelledby="criteria-chart-title criteria-chart-desc">
          <title id="criteria-chart-title">표현별 감성 점수와 합계</title><desc id="criteria-chart-desc">친절은 +1, 혼잡은 -2입니다. 합계는 -1로 부정입니다. 양수는 0선 위, 음수는 아래에 표시합니다.</desc>
          <g className="criteria-grid">{[50,105,160,215,270,325].map(y=><line key={y} x1="58" x2="866" y1={y} y2={y}/>)}</g>
          <g className="criteria-axis-text">{['+2','+1','0','−1','−2','−3'].map((label,index)=><text key={label} x="40" y={55+index*55} textAnchor="end">{label}</text>)}</g>
          <text className="criteria-direction positive" x="58" y="23">긍정 점수 ↑</text>
          <text className="criteria-direction negative" x="866" y="349" textAnchor="end">부정 점수 ↓</text>
          <path className="criteria-bar bar-positive" d="M152 160V121Q152 105 168 105H214Q230 105 230 121V160Z"/>
          <path className="criteria-bar bar-negative" d="M391 160H469V254Q469 270 453 270H407Q391 270 391 254Z"/>
          <line className="criteria-total-divider" x1="595" x2="595" y1="72" y2="326"/>
          <path className="criteria-bar bar-total" d="M689 160H767V199Q767 215 751 215H705Q689 215 689 199Z"/>
          <line className="criteria-zero" x1="58" x2="866" y1="160" y2="160"/>
          <text className="criteria-bar-value value-positive" x="191" y="90" textAnchor="middle">+1</text>
          <text className="criteria-bar-value value-negative" x="430" y="296" textAnchor="middle">−2</text>
          <text className="criteria-bar-value value-total" x="728" y="240" textAnchor="middle">−1</text>
          <text className="criteria-calculation" x="728" y="88" textAnchor="middle">+1 − 2 = −1</text>
          <g className="criteria-bar-labels"><text x="191" y="363" textAnchor="middle">친절</text><text x="430" y="363" textAnchor="middle">혼잡</text><text x="728" y="363" textAnchor="middle">합계</text></g>
        </svg>
        <div className="criteria-chart-result"><span>합산 점수 −1</span><strong>부정</strong></div>
      </div>
      <footer><p>ⓘ 감성 분류와 문제 태그는 별개예요.</p><span>이해를 위한 예시</span></footer>
      <details><summary>자세한 기준 보기</summary><div className="criteria-details"><h3>점수 구간</h3><p>+2 이상: 강한 긍정 · +1: 약한 긍정 · 0: 중립 · −1: 약한 부정 · −2 이하: 강한 부정</p><h3>문맥 예외</h3><p>‘불편하지 않다’와 같은 부정 반전, 안내·가정 표현, 부분 문자열 오매칭 방지 규칙을 적용합니다. 예시는 기본 점수 합산을 설명하며, 실제 문장은 최종 분석 결과를 따릅니다.</p><h3>집계와 해석</h3><p>감성은 긍정·부정 판단이고, 주차·혼잡 등의 태그는 주제와 문제 유형입니다. 부정 비율은 화면에 표시된 집계 대상 문장 중 부정 문장의 비율입니다. 비로그인 세부 문제 미리보기와 전체 요약의 집계 범위는 화면 안내를 확인해 주세요.</p><p>후기 작성일은 실제 방문일과 다를 수 있습니다. 부정 점수나 비율은 사고 발생률·위험도·개선 우선순위를 의미하지 않습니다.</p></div></details>
    </div>
  </dialog>,document.body)
}
