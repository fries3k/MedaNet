import { useState } from 'react'
import { Link } from 'react-router'
import PageLayout, { PageSection } from '../components/PageLayout'
import Icon from '../components/Icon'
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
    answer: 'Yes. Open Offer equipment, select Make an offer and choose Donate permanently. Pick a local partner and describe your item. If the partner accepts, they will arrange the handover with you.',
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

const destinations = [
  {
    title: 'Frequently asked questions', to: '/resources/faq', action: 'Read the FAQ',
    description: 'Find answers about borrowing costs, damaged items and donations.',
    background: 'bg-mint',
    icon: 'M21 11a9 9 0 0 1-9 9c-1.5 0-3-.4-4.2-1L3 21l1.6-5A9 9 0 1 1 21 11ZM9.5 8.5a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1-1.5 2.2M12 15.6v.1',
  },
  {
    title: 'Helpful guides', to: '/resources/guides', action: 'Explore guides',
    description: 'Follow the steps to request, return or offer equipment.',
    background: 'bg-petal',
    icon: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  },
  {
    title: 'Partner directory', to: '/partners', action: 'Find a partner',
    description: 'Check local lending partners’ pickup points and opening hours.',
    background: 'bg-[#fffaf3]',
    icon: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  },
]

export default function Resources() {
  return (
    <article className="wrap pb-16">
      <header className="py-10 md:py-14">
        <h1 className="mb-3 text-4xl md:text-[2.75rem]">How can we help?</h1>
        <p>Find answers, follow a guide or get in touch with a local lending partner.</p>
      </header>

      <div className="grid gap-5 md:grid-cols-3">
        {destinations.map(({ title, to, action, description, background, icon }) => (
          <Link key={to} to={to} className={`group flex flex-col items-start rounded-2xl p-6 lg:p-8 ${background}`}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="mb-5 size-8" fill="none"
              stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
              <path d={icon} />
            </svg>
            <h2 className="mb-3 font-sans text-2xl leading-tight">{title}</h2>
            <p className="mb-6 font-normal text-muted">{description}</p>
            <span className="mt-auto inline-flex items-center gap-2 text-base group-hover:underline">
              {action} <Icon name="arrow" />
            </span>
          </Link>
        ))}
      </div>

      <section id="popular-guides" className="mt-12">
        <h2 className="mb-4 font-sans text-2xl">Popular guides</h2>
        <ul className="flex flex-wrap gap-x-8 gap-y-3">
          {guides.map(guide => (
            <li key={guide.id}>
              <Link className="text-link" to={`/resources/guides#${guide.id}`}>{guide.title}</Link>
            </li>
          ))}
        </ul>
      </section>

      <p id="need-help" className="mt-10 border-t border-rule pt-6">
        Still need help?{' '}
        <Link className="text-link" to="/contact">Contact us <Icon name="arrow" /></Link>
      </p>
    </article>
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
          <p className="mt-2">{guide.summary}</p>
          <ol className="helpful-steps">
            {guide.steps.map((step) => <li key={step}>{step}</li>)}
          </ol>
        </PageSection>
      ))}

      <p className="rounded-xl bg-petal px-6 py-5">
        Need more help? <Link className="text-link" to="/resources/faq">Read the FAQ</Link> or{' '}
        <Link className="text-link" to="/contact">contact us</Link>.
      </p>
    </PageLayout>
  )
}
