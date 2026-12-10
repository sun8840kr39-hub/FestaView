import AppLink from '../utils/AppLink'
import defaults from '../data/PricingFaqData'
import './PricingFaq.css'

export default function PricingFaq({ data = defaults, onInquiry }) {
  return <div className="fv-pricing-faq"><section className="faq-section">
    <div className="section-heading">{data.kicker && <span className="section-kicker">{data.kicker}</span>}<h2>{data.title}</h2></div>
    <div className="faq-list">{data.faqs.map(faq => <details className="faq-item" key={faq.question} open={faq.isOpen}>
      <summary><span className="question-mark" aria-hidden="true">Q.</span><span>{faq.question}</span><span className="faq-toggle" aria-hidden="true" /></summary>
      <div className="faq-answer">{faq.answer}</div>
    </details>)}</div>
    {data.showBottom && <p className="faq-bottom"><span>{data.bottomText}</span>{' '}{data.inquiryLink?.value ? <AppLink className="text-button" href={data.inquiryLink.value}>{data.inquiryLabel} →</AppLink> : <button className="text-button" type="button" onClick={() => onInquiry?.()}>{data.inquiryLabel}<svg width="15" height="15" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg></button>}</p>}
  </section></div>
}
