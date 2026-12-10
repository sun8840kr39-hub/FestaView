import { useId } from 'react'
import defaults from '../data/pricingHeroData'
import './PricingHero.css'

export default function PricingHero({ data = defaults }) {
  const titleId = useId()
  const style = Object.fromEntries(Object.entries(data).filter(([, value]) => typeof value === 'number' || (typeof value === 'string' && value.startsWith('#'))).map(([key, value]) => [`--pricing-${key}`, typeof value === 'number' ? `${value}px` : value]))
  return <div className="fv-pricing-hero" style={style}>
    <section className="pricing-hero-wrap" aria-labelledby={titleId}>
      {data.labelText && <p className="hero-label">{data.labelText}</p>}
      <h1 id={titleId}>{data.titleLine1}{data.titleLine1 && <br />}<span>{data.titleHighlight}</span>{data.titleLine2}</h1>
      <p className="hero-description">{data.descriptionLine1}{data.descriptionLine2 && <><br />{' '}{data.descriptionLine2}</>}</p>
    </section>
  </div>
}
