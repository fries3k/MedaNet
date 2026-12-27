import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { useAccounts } from '../components/Accounts'
import { partnerApplication } from '../navigation'
import Icon from '../components/Icon'
import { useCatalog } from '../data/catalogView'
import useEntrance from './home/useEntrance'
import van from '../assets/about/pexels-rdne-6646765.jpg'
import wheelchair from '../assets/about/pexels-rdne-6646772.jpg'
import cane from '../assets/about/pexels-eren-li-7188572.jpg'
import crutches from '../assets/about/pexels-pandaa-13185365.jpg'
import laptop from '../assets/about/pexels-mikhail-nilov-6592697.jpg'
import donation from '../assets/about/pexels-gustavo-fring-7489113.jpg'
import volunteers from '../assets/about/pexels-rdne-6647006.jpg'
import borrower from '../assets/about/pexels-rdne-6647126.jpg'
import team from '../assets/about/pexels-rdne-6646768.jpg'
import './About.css'

const stories = [
  {
    title: 'Medical equipment can be expensive',
    text: 'Buying a wheelchair, walker or pair of crutches for just a few weeks can place an unnecessary financial burden on individuals and families. Borrowing provides an alternative.',
    photo: cane, alt: 'Hands holding a white cane',
  },
  {
    title: 'Too much equipment goes unused',
    text: 'Equipment that once helped someone recover often ends up stored away in a garage or cupboard. Meanwhile, someone nearby may be looking for exactly that item.',
    photo: crutches, alt: 'Crutches resting against a wall',
  },
  {
    title: "Finding equipment shouldn't be difficult",
    text: 'Calling multiple organizations and searching across different websites takes time. MedaNet brings local lending partners and their available equipment together in one place.',
    photo: laptop, alt: 'A wheelchair user working on a laptop',
  },
]

const roles = [
  ['Contributors', 'Donate equipment or lend it temporarily.', donation, 'Two people passing a box between them'],
  ['Lending partners', 'Receive, inspect and manage equipment.', volunteers, 'Volunteers taking a group photo'],
  ['Borrowers', 'Find and borrow equipment when needed.', borrower, 'A volunteer talking with a man in a wheelchair'],
]

function Picture({ src, alt, eager = false }: { src: string, alt: string, eager?: boolean }) {
  return (
    <div className="about-picture">
      <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} />
    </div>
  )
}

function Story({ title, text, photo, alt }: typeof stories[number]) {
  const row = useEntrance<HTMLDivElement>()
  return (
    <div className="about-story" ref={row}>
      <Picture src={photo} alt={alt} />
      <div>
        <h3>{title}</h3>
        <p>{text}</p>
      </div>
    </div>
  )
}

const countDuration = 1450
const stagger = 160
const totalDuration = countDuration + 2 * stagger

function Statistics() {
  const { partners, directoryLoading, directoryError } = useAccounts()
  const catalog = useCatalog()
  const cities = new Set(partners.map(p => p.city.trim().replace(/\s+/g, ' ').toLocaleLowerCase('bs')).filter(Boolean))
  const ready = !directoryLoading && !directoryError && !!catalog.data
  const section = useRef<HTMLElement>(null)
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    if (!ready || !section.current) return
    if (!window.IntersectionObserver || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setElapsed(totalDuration)
      return
    }
    let frame = 0
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < 0.35) return
      observer.disconnect()
      const start = performance.now()
      function tick(now: number) {
        const time = Math.max(0, now - start)
        setElapsed(time)
        if (time < totalDuration) frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    }, { threshold: 0.35 })
    observer.observe(section.current)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [ready])

  const totals = [
    { label: 'Lending partners', count: partners.length },
    { label: 'Public equipment listings', count: catalog.data?.length ?? 0 },
    { label: 'Cities represented', count: cities.size },
  ]
  return (
    <section className="about-stats" ref={section}>
      <h2>MedaNet at a glance</h2>
      {ready ? (
        <dl className={elapsed > 0 ? 'wrap has-entered' : 'wrap'}>
          {totals.map(({ label, count }, index) => {
            const delay = index * stagger
            const progress = Math.min(1, Math.max(0, elapsed - delay) / countDuration)
            const value = Math.round(count * (1 - (1 - progress) ** 2))
            return (
              <div key={label} style={{ animationDelay: delay + 'ms' }}>
                <dt>{label}</dt>
                <dd><span aria-hidden="true">{value}</span><span className="sr-only">{count}</span></dd>
              </div>
            )
          })}
        </dl>
      ) : <p role="status">{directoryError || catalog.error ? 'Figures are currently unavailable.' : 'Loading figures…'}</p>}
    </section>
  )
}

export default function About() {
  const { hash } = useLocation()
  const flow = useEntrance<HTMLUListElement>()
  if (hash === '#contact') return <Navigate to="/contact" replace />

  return (
    <article className="about">
      <section id="our-mission">
        <div className="wrap about-intro">
          <Picture src={van} alt="A volunteer at the open doors of a van filled with boxes" eager />
          <div>
            <p className="about-label">Our mission</p>
            <h1>
              We believe medical equipment should be{' '}
              accessible to everyone, whenever they <span>need it.<svg viewBox="0 0 64 46" aria-hidden="true">
                <path pathLength="1" d="M3 37 Q14 42 32 35 C18 23 14 10 22 8 C29 6 34 15 35 20 C37 9 46 1 52 6 C60 14 43 30 32 35 Q44 41 61 30" />
              </svg></span>
            </h1>
            <p>MedaNet connects people across Bosnia and Herzegovina through local lending partners, giving unused medical equipment a second life.</p>
          </div>
          <Picture src={wheelchair} alt="A volunteer pushing a man in a wheelchair along a sidewalk" eager />
        </div>
      </section>

      <section className="wrap about-stories">
        <h2>Why do we care?</h2>
        {stories.map(story => <Story key={story.title} {...story} />)}
      </section>

      <Statistics />

      <section className="wrap about-roles" id="how-medanet-works">
        <h2>Three roles. One community.</h2>
        <ul ref={flow}>
          {roles.map(([name, description, image, alt], index) => (
            <li key={name}>
              <Picture src={image} alt={alt} />
              {index < roles.length - 1 && (
                <svg viewBox="0 0 110 42" aria-hidden="true">
                  <path pathLength="1" d="M4 30 Q48 -10 104 23 L88 24 M104 23 L96 9" />
                </svg>
              )}
              <h3>{name}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ul>
        <p>Local lending partners coordinate equipment preparation, availability, pickups and returns, providing a central point of contact for everyone involved.</p>
        <Link className="text-link" to="/equipment">Browse equipment <Icon name="arrow" /></Link>
      </section>

      <section id="become-a-lending-partner">
        <div className="wrap about-partner">
          <Picture src={team} alt="Volunteers gathered beside a van with a wheelchair user" />
          <div>
            <h2>Help make equipment more accessible in your community.</h2>
            <p>If your organization manages medical equipment and wants to make it easier for people to find and borrow, become a MedaNet lending partner.</p>
            <p>Sign in or create an account, then submit your organization’s details in Account Settings.</p>
            <Link className="btn" to={partnerApplication}>Become a lending partner <Icon name="arrow" /></Link>
          </div>
        </div>
      </section>

      <section className="wrap about-contact">
        <h2>Have a question?</h2>
        <p>We'd love to hear from you.</p>
        <Link className="btn" to="/contact">Contact us <Icon name="arrow" /></Link>
      </section>
    </article>
  )
}
