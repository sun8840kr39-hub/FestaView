import { useState } from 'react'
import PricingPlans from '../components/PricingPlans'
import PricingConsult from '../components/PricingConsult'
import PricingFaq from '../components/PricingFaq'
import PricingFooter from '../components/PricingFooter'
import PricingHero from '../components/PricingHero'
import './PricingPage.css'

export default function PricingPage() {
  const [inquiry, setInquiry] = useState(null)
  const openInquiry = (interest = '아직 모르겠어요') => setInquiry({ interest })
  return <>
    <main className="fv-pricing-page"><div className="fv-pricing-container">
      <PricingHero />
      <PricingPlans onInquiry={plan => openInquiry(plan.name)} />
      <PricingConsult onInquiry={() => openInquiry()} />
      <PricingFaq onInquiry={() => openInquiry()} />
      <PricingFooter inquiry={inquiry} onInquiry={openInquiry} onClose={() => setInquiry(null)} />
    </div></main>
  </>
}
