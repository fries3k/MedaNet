import { Link } from 'react-router'
import Icon from '../../components/Icon'

const steps = [
  { title: 'Find equipment', text: 'Choose your city to see what’s available nearby.' },
  { title: 'Request dates', text: 'Select pickup and return dates. The partner will confirm your request.' },
  { title: 'Collect and return', text: 'Pick up your equipment and return it to the same partner.' },
]

export default function BorrowingSteps() {
  return (
    <section className="steps-section" aria-labelledby="steps-title">
      <div className="steps-heading">
        <h2 id="steps-title">How borrowing works</h2>
        <Link className="text-link" to="/borrow/how-it-works">Borrowing guide <Icon name="arrow" /></Link>
      </div>
      <ol className="steps" role="list">
        {steps.map(({ title, text }, index) => (
          <li key={title}>
            <span className="step-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
