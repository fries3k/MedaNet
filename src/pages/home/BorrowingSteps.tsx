import { Link } from 'react-router'
import Icon from '../../components/Icon'

import navigation from '../../assets/home/undraw_navigation_agc7.svg'
import booking from '../../assets/home/undraw_booking_8vl5.svg'
import collection from '../../assets/home/undraw_order-delivered_gy61.svg'
import useEntrance from './useEntrance'

const steps = [
  { image: navigation, title: 'Find equipment', text: 'Choose your city to see what’s available nearby.' },
  { image: booking, title: 'Request dates', text: 'Select pickup and return dates. The partner will confirm your request.' },
  { image: collection, title: 'Collect and return', text: 'Pick up your equipment and return it to the same partner.' },
]

function Step({ step, index }: { step: typeof steps[number], index: number }) {
  const art = useEntrance<HTMLDivElement>()
  return (
    <li>
      <div ref={art} className="step-art">
        <img src={step.image} alt="" loading="lazy" />
        <span className="step-number" aria-hidden="true">{index + 1}</span>
        {index < 2 && (
          <span className="step-route" aria-hidden="true">
            <svg viewBox="0 0 120 60" preserveAspectRatio="none">
              <path d={index === 0 ? 'M3 44 Q52 -19 117 36' : 'M3 18 Q62 82 117 15'} />
            </svg>
          </span>
        )}
      </div>
      <h3>{step.title}</h3>
      <p>{step.text}</p>
    </li>
  )
}

export default function BorrowingSteps() {
  return (
    <section className="steps-section" aria-labelledby="steps-title">
      <h2 id="steps-title">How borrowing works</h2>
      <ol className="steps" role="list">
        {steps.map((step, index) => <Step key={step.title} step={step} index={index} />)}
      </ol>
      <Link className="text-link" to="/borrow/how-it-works">View borrowing guide <Icon name="arrow" /></Link>
    </section>
  )
}
