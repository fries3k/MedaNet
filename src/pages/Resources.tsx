import { useState } from 'react'
import { Link } from 'react-router'
import PageLayout, { PageSection } from '../components/PageLayout'
import { guides } from '../data/guides'

const faqs = [
  {
    question: 'Do I need an account to browse equipment?',
    answer: 'No. Anyone can browse equipment, partners, guides and community posts. You only need an account when you want to request, offer or post something.',
  },
  {
    question: 'How much does it cost to borrow equipment?',
    answer: 'Regular loans are free and deposit-free. For specialist items such as hospital beds, the partner may need to arrange transport or setup and will confirm any cost with you before the loan.',
  },
  {
    question: 'How long can I borrow an item?',
    answer: 'You choose the dates in your request and the partner confirms them. If you need it longer, you can ask for an extension from My Activity. Some items lent by private owners have a latest possible return date.',
  },
  {
    question: 'How do I pick up the equipment?',
    answer: "Pickup happens at the partner's pickup point. Some partners also offer delivery by arrangement, which is shown on the equipment page.",
  },
  {
    question: 'What happens if the equipment gets damaged?',
    answer: 'Report the problem as soon as possible from My Activity. The partner compares the item with its pickup record and agrees on a repair or replacement with you. Reporting quickly is always the right thing to do.',
  },
  {
    question: 'Is the equipment clean and safe to use?',
    answer: 'Partners inspect and clean every item before it is listed and after each return. Items with an open problem report are not available until they are fixed.',
  },
  {
    question: 'Can I donate equipment I no longer need?',
    answer: 'Yes. Use Offer equipment to choose a local partner and describe your item. The partner reviews your offer, inspects the item and lists it for others to borrow.',
  },
  {
    question: 'What is the difference between donating and lending temporarily?',
    answer: 'A donation gives the item to the partner permanently. A temporary loan lets you keep ownership and agree on a date when you get the item back.',
  },
  {
    question: 'Can MedaNet tell me which equipment I need?',
    answer: 'No. MedaNet does not give medical advice. Please ask your doctor or physiotherapist which equipment is right for you.',
  },
]

export default function Resources() {
  return (
    <PageLayout title="Resources">
      <p>Answers, step-by-step guides and local contacts to help you borrow, return and share medical equipment.</p>

      <div className="resource-grid">
        <ResourceCard to="/resources/faq" title="Frequently asked questions" text="Quick answers about borrowing, costs, damage and donations." />
        <ResourceCard to="/resources/guides" title="Helpful guides" text="Step-by-step help for borrowing, returning and offering equipment." />
        <ResourceCard to="/partners" title="Partner directory" text="Find local organizations, their pickup points and opening hours." />
      </div>

      <PageSection id="popular-guides" title="Popular guides">
        <ul>
          {guides.map((guide) => (
            <li key={guide.id}>
              <Link className="text-link" to={`/resources/guides#${guide.id}`}>{guide.title}</Link> — {guide.summary}
            </li>
          ))}
        </ul>
      </PageSection>

      <PageSection id="need-help" title="Still need help?">
        <p>If you cannot find an answer, our team is happy to help.</p>
        <Link className="text-link" to="/contact">Contact us</Link>
      </PageSection>
    </PageLayout>
  )
}

function ResourceCard({ to, title, text }: { to: string, title: string, text: string }) {
  return (
    <Link className="resource-card" to={to}>
      <h2>{title}</h2>
      <p>{text}</p>
    </Link>
  )
}

export function FAQ() {
  const [search, setSearch] = useState('')
  const term = search.trim().toLowerCase()
  const results = faqs.filter((faq) =>
    faq.question.toLowerCase().includes(term) || faq.answer.toLowerCase().includes(term),
  )

  return (
    <PageLayout title="Frequently asked questions">
      <label className="faq-search">
        <span>Search questions</span>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="e.g. damage, cost, return"
        />
      </label>

      {results.length === 0 ? (
        <p>
          No questions match "{search}". Try another word or{' '}
          <Link className="text-link" to="/contact">contact us</Link>.
        </p>
      ) : (
        <div className="faq-list">
          {results.map((faq) => (
            <details key={faq.question} className="faq-item">
              <summary>{faq.question}</summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      )}
    </PageLayout>
  )
}

export function Guides() {
  return (
    <PageLayout title="Helpful guides">
      {guides.map((guide) => (
        <PageSection key={guide.id} id={guide.id} title={guide.title}>
          <p>{guide.summary}</p>
          <ol>
            {guide.steps.map((step) => <li key={step}>{step}</li>)}
          </ol>
        </PageSection>
      ))}

      <p>
        Need more help? <Link className="text-link" to="/resources/faq">Read the FAQ</Link> or{' '}
        <Link className="text-link" to="/contact">contact us</Link>.
      </p>
    </PageLayout>
  )
}
