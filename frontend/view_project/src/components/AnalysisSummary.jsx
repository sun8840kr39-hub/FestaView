import React from 'react'
import { summaryData } from '../data/analysisTopData'
import './AnalysisSummary.css'

const percent = (value, total) => total ? (value / total * 100).toFixed(1) : '0.0'

export default function AnalysisSummary({ data = summaryData }) {
  const p = data
  return (
    <div className="fv-analysis-summary"><div className="main-summary"><section className="summary" aria-label="분석 핵심 지표" aria-live="polite">
      <div className="metric"><div className="metric-label">전체 분석 문장 수</div><div className="metric-value"><span>{p.totalCount}</span><span className="unit">건</span></div><p className="metric-detail">선택한 기간 내 <strong>전체 문장</strong> 기준</p></div>
      <div className="metric"><div className="metric-label">전체 항목 언급 문장 수</div><div className="metric-value"><span>{p.mentionCount}</span><span className="unit">건</span></div><p className="metric-detail">전체 {p.totalCount}건 중 {p.mentionCount}건 · <strong>{percent(p.mentionCount, p.totalCount)}%</strong></p></div>
      <div className="metric"><div className="metric-label">전체 문장의 부정 비율</div><div className="metric-value negative"><span>{percent(p.negativeCount, p.totalCount)}</span><span className="unit">%</span>{p.showPositive && <span className="metric-positive">긍정 {percent(p.totalCount - p.negativeCount, p.totalCount)}% ({p.totalCount - p.negativeCount}/{p.totalCount}건)</span>}</div><p className="metric-detail">전체 문장 <strong>{p.totalCount}건</strong> 중 부정 <strong>{p.negativeCount}건</strong></p></div>
    </section></div></div>
  )
}
