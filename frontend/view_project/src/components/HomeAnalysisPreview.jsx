import { useId, useState } from 'react'
import defaults from '../data/homePreviewData'
import icons from '../data/homePreviewIcons'
import './HomeAnalysisPreview.css'

const number = (value, digits = 0) => Number(value).toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
function Icon({ name, size = '' }) {
  // 아이콘 경로는 함께 제공된 고정 SVG 파일에서만 가져옵니다.
  return <svg className={`icon ${size}`} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: icons[name] || icons.chart }} />
}

export default function HomeAnalysisPreview({ data = defaults }) {
  const id = useId()
  const [selected, setSelected] = useState(0)
  const [notice, setNotice] = useState('')
  const dataset = data.datasets[selected]
  const evidence = () => {
    if (data.evidenceLink?.value) window.location.assign(data.evidenceLink.value)
    else setNotice(data.evidenceEmptyMessage)
  }
  return (
    <div className="fv-home-preview" id="analysis-preview">
      <div className="analysis-wrap"><div className="container">
        <section aria-labelledby={`${id}-title`}>
          <div className="section-heading"><div><h2 id={`${id}-title`}>{data.sectionTitle}</h2><p>{data.sectionDescription}</p></div><span className="section-aside"><Icon name="chart" size="sm" />{data.asideText}</span></div>
          <div className="preview-shell">
            <div className="filter-bar">
              <fieldset className="dataset-field"><legend className="field-label">{data.datasetFieldLabel}</legend><div className="dataset-switch">{data.datasets.map((item, index) => <label className="dataset-option" key={item.optionLabel}><input type="radio" name={`${id}-dataset`} value={index} checked={index === selected} onChange={() => { setSelected(index); setNotice('') }} /><span>{item.optionLabel}</span></label>)}</div></fieldset>
              <div><label htmlFor={`${id}-festival`} className="field-label">{data.festivalFieldLabel}</label><div className="select-wrap"><select id={`${id}-festival`} aria-describedby={`${id}-scope`} key={`festival-${selected}`} defaultValue="current"><option value="current">{dataset.festivalLabel}</option><option disabled>{data.festivalPendingLabel}</option></select><Icon name="down" /></div></div>
              <div><label htmlFor={`${id}-year`} className="field-label">{data.yearFieldLabel}</label><div className="select-wrap"><select id={`${id}-year`} aria-describedby={`${id}-scope`} key={`year-${selected}`} defaultValue="current"><option value="current">{dataset.yearLabel}</option><option disabled>{data.yearPendingLabel}</option></select><Icon name="down" /></div></div>
            </div>
            <div className="data-scope" aria-live="polite" aria-atomic="true"><span className="badge badge-purple">{dataset.badgeText}</span><p id={`${id}-scope`}>{dataset.scopeNote}</p></div>
            <div className="metrics" role="group" aria-label={data.sectionTitle}>
              {[[data.reviewsLabel, dataset.reviewCount, '건', data.reviewsCaption], [data.sentencesLabel, dataset.sentenceCount, '문장', data.sentencesCaption], [data.negativeLabel, dataset.negativeRate, '%', data.negativeCaption]].map(([label, value, unit, caption], index) => <div className={`metric${index === 2 ? ' metric-negative' : ''}`} key={label}><p className="metric-label">{label}</p><div className="metric-bottom"><strong className="metric-value">{number(value, index === 2 ? 1 : 0)}<span className="unit">{unit}</span></strong><span className="metric-caption">{caption}</span></div></div>)}
            </div>
            <div className="operation-grid">{dataset.operations.map(item => <article className="operation-card" key={item.title}>
              <div className="operation-top"><div className="operation-title"><Icon name={item.icon} /><h3>{item.title}</h3></div>{item.badgeText && <span className={`badge badge-${item.badgeStyle}`}>{item.badgeText}</span>}</div>
              <div className="operation-rate"><strong className="rate-number">{number(item.rate, 1)}<small>%</small></strong><span className="rate-label">{data.rateLabel}</span></div>
              <div className="rate-track"><div className="rate-fill" style={{ width: `${item.rate}%` }} /></div>
              <p className="operation-count">부정 {number(item.negativeCount)}문장 · 전체 {number(item.totalCount)}문장</p>
              <button type="button" className="operation-link" onClick={evidence}><span>{data.operationLinkLabel}</span><Icon name="chevron" size="xs" /></button>
            </article>)}</div>
            <div className="evidence-peek"><Icon name="quote" /><div className="evidence-peek-copy"><p className="evidence-peek-label">{dataset.peekLabel}</p><p className="evidence-peek-text">{dataset.peekText}</p></div><button type="button" className="text-link" onClick={evidence}>{data.peekLinkLabel}<Icon name="chevron" size="xs" /></button></div>
            <div className="preview-footer"><p className="analysis-caution"><Icon name="info" size="xs" /><span>{data.cautionLine1}<br />{data.cautionLine2}</span></p><div className="preview-actions"><button type="button" className="button button-secondary" onClick={evidence}><Icon name="document" size="sm" />{data.evidenceButtonLabel}</button><a className="button button-primary" href={data.detailLink?.value || '?screen=SCR_02'}>{data.detailButtonLabel}<Icon name="arrow" size="sm" /></a></div></div>
            <p className="sr-only" role="status">{dataset.optionLabel}</p>
          </div>
          {notice && <div className="data-scope" role="status"><span>{notice}</span><button type="button" className="text-link" onClick={() => setNotice('')} aria-label="안내 닫기">닫기</button></div>}
        </section>
      </div></div>
    </div>
  )
}
