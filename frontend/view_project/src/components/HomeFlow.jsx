import { useId } from 'react'
import homeFlowData from '../data/homeFlowData'
import './HomeFlow.css'

export default function HomeFlow({ data = homeFlowData }) {
  const titleId = useId()
  return (
    <div className="fv-home-flow">
      <div className="flow-wrap">
        <section className="flow-section" aria-labelledby={titleId}>
          <div className="section-heading">
            <h2 id={titleId}>{data.title}</h2>
          </div>
          <div className="flow-shell">
            <ol className="flow-list">
              {data.steps.map((step, index) => <li className="flow-item" key={`${index}-${step.stepTitle}`}>
                <div className="flow-step-name">
                  <span className="step-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                  <span className="step-title">{step.stepTitle}</span>
                </div>
                <p>{step.stepDescription}</p>
              </li>)}
            </ol>
          </div>
        </section>
      </div>
    </div>
  )
}

