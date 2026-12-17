import AppLink from '../utils/AppLink'
import { useState } from 'react'
import defaults from '../data/pricingPlansData'
import './PricingPlans.css'

function PlanIcon({ name }) {
  return <svg className="plan-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === 'video' && <><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M3 9h18M7 6.5h.01M10 6.5h.01m0 6 5 3-5 3z" /></>}
    {name === 'folder' && <><path d="M3 8V6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8Z" /><path d="M3 9h18" /></>}
    {name === 'grid' && <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>}
    {name === 'building' && <path d="M4 21V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v16M17 9h3a1 1 0 0 1 1 1v11M2 21h20M9 21v-5h4v5M8 7h1m3 0h1M8 11h1m3 0h1" />}
  </svg>
}
const Arrow = () => <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>

export default function PricingPlans({ data = defaults, onInquiry }) {
  const [notice, setNotice] = useState('')
  const inquire = plan => {
    if (onInquiry) onInquiry(plan)
    else setNotice(`${plan.name} 문의 연결을 준비 중입니다.`)
  }
  return <div className="fv-pricing-plans"><section className="plans-section" aria-label={data.sectionTitle}>
    <h2 className="sr-only">{data.sectionTitle}</h2>
    <div className="plans-grid">{data.plans.map(plan => <article className={`plan-card${plan.isFeatured ? ' featured' : ''}`} key={plan.name}>
      {plan.badge && <span className="plan-badge">{plan.badge}</span>}
      <div className="plan-heading"><div className="plan-title-row"><h3 className="plan-title">{plan.name}{plan.englishName && <span className="plan-english-name" lang="en">{plan.englishName}</span>}</h3><PlanIcon name={plan.icon} /></div><p className="plan-audience">{plan.audience}</p></div>
      <div className="plan-price"><strong className="price">{plan.price}</strong>{plan.priceNote && <p className="price-note">{plan.priceNote}</p>}</div>
      <p className="plan-description">{plan.description}</p>
      {plan.buttonLink?.value ? <AppLink className={`button button-${plan.buttonStyle} plan-button`} href={plan.buttonLink.value}>{plan.buttonLabel}{plan.showArrow && <Arrow />}</AppLink> : <button className={`button button-${plan.buttonStyle} plan-button`} type="button" onClick={() => inquire(plan)}>{plan.buttonLabel}{plan.showArrow && <Arrow />}</button>}
      <div className="plan-features"><p className="feature-label">{plan.featureLabel}</p><ul className="feature-list">{plan.features.map(item => <li key={item.feature}><svg className="check" viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 4 8-8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg><span>{item.feature}</span></li>)}</ul></div>
    </article>)}</div>
    {data.showNote && <p className="plans-note"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><circle cx="10" cy="10" r="7.5" /><path d="M10 9v5m0-8v1" /></svg><span>{data.noteText}</span></p>}
    {notice && <p className="plans-note" role="status">{notice}</p>}
  </section></div>
}
