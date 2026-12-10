import { useId } from 'react'
import defaults from '../data/pricingComparisonData'
import './PricingComparison.css'

export default function PricingComparison({ data = defaults }) {
  const titleId = useId()
  const noteId = useId()
  const featured = data.highlightFeatured ? 'featured-column' : undefined
  return <div className="fv-pricing-comparison">
    <section className="features-section" aria-labelledby={titleId}>
      <div className="section-heading">
        {data.kicker && <span className="section-kicker">{data.kicker}</span>}
        <h2 id={titleId}>{data.title}</h2>
        {data.description && <p>{data.description}</p>}
      </div>
      {data.mobileHint && <p className="mobile-table-hint">{data.mobileHint}<svg width="15" height="15" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg></p>}
      <div className="table-shell"><div className="table-scroll" role="region" aria-label={data.tableLabel} tabIndex={0}>
        <table className="comparison-table" aria-describedby={data.footnote1 || data.footnote2 ? noteId : undefined}>
          <caption className="sr-only">{data.tableCaption}</caption>
          <thead><tr><th scope="col">{data.headerActivity}</th><th scope="col">{data.headerFree}</th><th scope="col" className={featured}>{data.headerProject}</th><th scope="col">{data.headerSubscription}</th><th scope="col">{data.headerEnterprise}</th></tr></thead>
          <tbody>{data.rows.map(row => <tr key={row.rowLabel}>
            <th scope="row">{row.rowLabel}</th>
            {row.freeValue ? <td className="free-value">{row.freeValue}</td> : <td className="dash"><span aria-hidden="true">{data.emptyMark}</span><span className="sr-only">{data.emptyAriaLabel}</span></td>}
            <td className={featured}>{row.projectValue}</td><td>{row.subscriptionValue}</td><td>{row.enterpriseValue}</td>
          </tr>)}</tbody>
        </table>
      </div></div>
      {(data.footnote1 || data.footnote2) && <p className="table-footnote" id={noteId}>{data.footnote1}{data.footnote1 && data.footnote2 && <br />}{data.footnote2}</p>}
    </section>
  </div>
}
