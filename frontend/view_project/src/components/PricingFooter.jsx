import AppLink from '../utils/AppLink'
import { useEffect, useRef } from 'react'
import defaults from '../data/PricingFooterData'
import './PricingFooter.css'

export default function PricingFooter({ data = defaults, inquiry, onInquiry, onClose }) {
  const dialog = useRef(null)
  const form = useRef(null)
  useEffect(() => {
    if (!inquiry) return
    const modal = dialog.current
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    const interest = form.current?.elements.namedItem('interest')
    if (interest) interest.value = data.interestOptions.some(option => option.label === inquiry.interest) ? inquiry.interest : data.interestOptions[0]?.label
    if (!modal.open) modal.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      if (modal.open) modal.close()
      form.current?.reset()
      document.body.style.overflow = previousOverflow
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [inquiry, data])
  const close = () => onClose?.()
  return <div className="fv-pricing-footer"><footer className="footer-block">
    <div className="footer-inner"><div><AppLink className="footer-brand" href={data.brandLink?.value || '/'}>{data.brandName}</AppLink><p className="footer-copyright">{data.copyrightText}</p></div>
      <nav className="footer-links" aria-label="하단 안내">{data.footerLinks.map(item => item.actionType === 'inquiry' ? <button className="footer-link" type="button" key={item.label} onClick={() => onInquiry?.(item.inquiryInterest)}>{item.label}</button> : item.actionType === 'link' && item.link?.value ? <AppLink className="footer-link" key={item.label} href={item.link.value}>{item.label}</AppLink> : <button className="footer-link" type="button" key={item.label} disabled>{item.label}<span className="ready-label">{data.pendingLabel}</span></button>)}</nav>
    </div>
    <dialog ref={dialog} className="inquiry-dialog" aria-label={data.dialogTitle} onCancel={event => { event.preventDefault(); close() }} onClose={close} onClick={event => {
      if (event.target !== dialog.current) return
      const bounds = dialog.current.getBoundingClientRect()
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) close()
    }}>
      <div className="dialog-content">
        <div className="dialog-heading"><div><span className="section-kicker">{data.dialogKicker}</span><h2>{data.dialogTitle}</h2></div><button className="dialog-close" type="button" onClick={close} aria-label={data.dialogCloseLabel}><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg></button></div>
        <p className="preview-notice"><strong>{data.noticeTitle}</strong><br />{data.noticeText}</p>
        <form className="inquiry-form" ref={form} onSubmit={event => event.preventDefault()}>
          <label className="form-field"><span className="field-label">{data.companyLabel}</span><input name="company" type="text" placeholder={data.companyPlaceholder} autoComplete="organization" /></label>
          <label className="form-field"><span className="field-label">{data.emailLabel}</span><input name="email" type="email" placeholder={data.emailPlaceholder} autoComplete="email" /></label>
          <div className="form-row"><label className="form-field"><span className="field-label">{data.interestLabel}</span><select name="interest" className="interest-select">{data.interestOptions.map(option => <option value={option.label} key={option.label}>{option.label}</option>)}</select></label><label className="form-field"><span className="field-label">{data.eventCountLabel}</span><input name="eventCount" type="text" placeholder={data.eventCountPlaceholder} /></label></div>
          <label className="form-field"><span className="field-label">{data.messageLabel}</span><textarea name="message" placeholder={data.messagePlaceholder} /></label>
        </form>
        <div className="dialog-actions"><button className="button button-outline" type="button" onClick={close}>{data.dismissText}</button><button className="button" type="button" disabled>{data.submitText}</button></div>
      </div>
    </dialog>
  </footer></div>
}
