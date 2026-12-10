import { useId } from 'react'
import homeHeroData, { colorKeys, pixelKeys } from '../data/homeHeroData'
import './HomeHero.css'

export default function HomeHero({ data = homeHeroData }) {
  const titleId = useId()
  const style = Object.fromEntries([
    ...pixelKeys.map(key => [`--hero-${key}`, `${data[key]}px`]),
    ...colorKeys.map(key => [`--hero-${key}`, data[key]]),
  ])
  return (
    <div className="fv-home-hero" style={style}>
      <div className="wrap">
        <section className="intro" aria-labelledby={titleId}>
          <div className="intro-head">
            {data.eyebrowText && <p className="eyebrow"><svg className="icon sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V11M10 20V4M16 20v-6M22 20H2" /></svg>{data.eyebrowText}</p>}
            <h1 id={titleId}>{data.title}</h1>
          </div>
        </section>
      </div>
    </div>
  )
}
