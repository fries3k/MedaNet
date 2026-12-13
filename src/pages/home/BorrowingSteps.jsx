import find from '../../assets/find-an-item.webp'
import dates from '../../assets/request-dates.webp'
import pickup from '../../assets/pickup-return.webp'

const steps = [
  { title: 'Find an item', text: 'Browse by city and see what’s available.', art: find },
  { title: 'Request dates', text: 'Choose when you need it and wait for the partner to confirm.', art: dates },
  { title: 'Pick up and return', text: 'Arrange collection and return it to the same partner.', art: pickup },
]

export default function BorrowingSteps() {
  return (
    <section className="steps-section wrap" aria-labelledby="steps-title">
      <h2 id="steps-title">How borrowing works</h2>
      <ol className="steps">
        {steps.map(({ title, text, art }, index) => (
          <li key={title}>
            <img src={art} alt="" className="step-art" width="420" height="420" />
            {index < steps.length - 1 && (
              <svg className="step-path" viewBox="0 0 150 35" preserveAspectRatio="none" aria-hidden="true">
                <path d="M2 20C49 -10 97 45 146 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeDasharray="6 6" strokeLinecap="round" />
              </svg>
            )}
            <h3><span className="step-index" aria-hidden="true">{index + 1}.</span> {title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
