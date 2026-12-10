import { useState } from 'react'
import PricingPlans from '../components/PricingPlans'
import PricingConsult from '../components/PricingConsult'
import PricingComparison from '../components/PricingComparison'
import PricingFaq from '../components/PricingFaq'
import PricingFooter from '../components/PricingFooter'
import HomeHeader from '../components/HomeHeader'
import PricingHero from '../components/PricingHero'
import headerData from '../data/homeHeaderData'
import './PricingPage.css'

const pricingHeader = { ...headerData, navItems: headerData.navItems.map(item => item.link.value === '#usage-guide' ? { ...item, link: { ...item.link, value: '/#usage-guide' } } : item) }
export default function PricingPage() {
  const [inquiry, setInquiry] = useState(null)
  const openInquiry = (interest = '아직 모르겠어요') => setInquiry({ interest })
  return <>
    <HomeHeader data={pricingHeader} />
    <main className="fv-pricing-page"><div className="fv-pricing-container">
      <PricingHero />
      <PricingPlans onInquiry={plan => openInquiry(plan.name)} />
      <PricingConsult onInquiry={() => openInquiry()} />
      <PricingComparison />
      <PricingFaq onInquiry={() => openInquiry()} />
      <PricingFooter inquiry={inquiry} onInquiry={openInquiry} onClose={() => setInquiry(null)} />
    </div></main>
  </>
}
