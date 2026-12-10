import AppLink from '../utils/AppLink'
import { authUrl } from '../utils/authNavigation'
import { useId } from 'react'
import defaults from '../data/homeWorkspaceCtaData'
import './HomeWorkspaceCta.css'

function CtaLink({ href, className, children }) {
  return href ? <AppLink className={className} href={href}>{children}</AppLink> : <button className={className} type="button" disabled title="연결 준비 중">{children}</button>
}

export default function HomeWorkspaceCta({ data = defaults }) {
  const titleId = useId()
  return <div className="fv-home-workspace-cta"><div className="cta-wrap">
    <section className="workspace-cta" aria-labelledby={data.title ? titleId : undefined}>
      <div className="cta-main">
        <div className="cta-text">
          {data.eyebrow && <p className="cta-eyebrow">{data.eyebrow}</p>}
          {data.title && <h2 className="cta-title" id={titleId}>{data.title}</h2>}
          {data.description && <p className="cta-desc">{data.description}</p>}
        </div>
        <div className="cta-buttons">
          {data.primaryButtonText && <CtaLink className="button button-primary" href={data.primaryButtonLink?.value || authUrl('login', '/?screen=SCR_04')}>
            {data.primaryButtonText}
            {data.showArrowIcon && <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>}
          </CtaLink>}
          {data.showSecondaryButton && data.secondaryButtonText && <CtaLink className="button button-secondary" href={data.secondaryButtonLink?.value || '/?screen=SCR_08'}>{data.secondaryButtonText}</CtaLink>}
        </div>
      </div>
      {data.showPlan && <div className="cta-plan">
        {data.planLabel && <span className="cta-plan-label">{data.planLabel}</span>}
        <div className="plan-options">{data.planOptions.map(option => <span key={option.label}>{option.label}</span>)}</div>
      </div>}
    </section>
  </div></div>
}

