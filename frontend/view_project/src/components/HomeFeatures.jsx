import AppLink from '../utils/AppLink'
import { authUrl } from '../utils/authNavigation'
import { useId } from 'react'
import homeFeaturesData from '../data/homeFeaturesData'
import './HomeFeatures.css'

function FeatureIcon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      {name === 'chart' && <><path d="M4 20h16" /><path d="M7 16v-5M12 16V6M17 16v-8" /></>}
      {name === 'document' && <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></>}
      {name === 'folder' && <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />}
      {name === 'check' && <path d="M20 6L9 17l-5-5" />}
      {name === 'calendar' && <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></>}
    </svg>
  )
}

export default function HomeFeatures({ data = homeFeaturesData }) {
  const titleId = useId()
  return (
    <div className="fv-home-features" id="usage-guide">
      <div className="features-wrap">
        <section className="content-section" aria-labelledby={data.headingTitle ? titleId : undefined}>
          {(data.headingTitle || data.headingDescription) && <div className="section-heading"><div>
            {data.headingTitle && <h2 id={titleId}>{data.headingTitle}</h2>}
            {data.headingDescription && <p className="section-desc">{data.headingDescription}</p>}
          </div></div>}
          <div className="feature-grid">
            {data.cards.map(card => <article className="feature-card" key={card.stepLabel}>
              <div className="feature-top"><span className="feature-step">{card.stepLabel}</span><span className="feature-icon"><FeatureIcon name={card.icon} /></span></div>
              <h3 className="card-title">{card.title}</h3>
              <p className="card-desc">{card.description}</p>
              {card.link?.value && <AppLink className="text-link" href={card.link.value.includes('SCR_04') ? authUrl('login', '/' + card.link.value) : card.link.value}>{card.linkText}<svg className="icon sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></AppLink>}
            </article>)}
          </div>
        </section>
      </div>
    </div>
  )
}

