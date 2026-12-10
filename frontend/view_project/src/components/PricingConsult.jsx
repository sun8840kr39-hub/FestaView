import AppLink from '../utils/AppLink'
import { useId, useState } from 'react'
import defaults from '../data/pricingConsultData'
import './PricingConsult.css'

export default function PricingConsult({ data = defaults, onInquiry }) {
  const titleId = useId()
  const [notice, setNotice] = useState(false)
  const style = Object.fromEntries(Object.entries(data).filter(([, value]) => typeof value === 'number' || (typeof value === 'string' && value.startsWith('#'))).map(([key, value]) => [`--consult-${key}`, typeof value === 'number' ? `${value}px` : value]))
  const buttonContent = <>{data.buttonText}<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 10h12m-5-5 5 5-5 5" /></svg></>
  return <section className="fv-pricing-consult" style={style} aria-labelledby={titleId}>
    <div className="consult-banner">
      <div className="consult-content">
        <span className="consult-icon"><svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-4 3V11.5A7.5 7.5 0 0 1 9.5 4h3a7.5 7.5 0 0 1 7.5 7.5Z" /><path d="M7 10h8M7 14h5" /></svg></span>
        <div className="consult-text"><h2 className="consult-title" id={titleId}>{data.title}</h2><p className="consult-description">{data.description}</p></div>
      </div>
      {data.buttonLink?.value ? <AppLink className="consult-button" href={data.buttonLink.value}>{buttonContent}</AppLink> : <button className="consult-button" type="button" onClick={() => onInquiry ? onInquiry() : setNotice(true)}>{buttonContent}</button>}
    </div>
    {notice && <p className="consult-notice" role="status">문의 연결을 준비 중입니다.</p>}
  </section>
}
