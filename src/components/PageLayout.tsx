import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { Link } from 'react-router'

type PageProps = { title: string, children: ReactNode, className?: string }
type SectionProps = { id: string, title: string, children?: ReactNode }

export default function PageLayout({ title, children, className = 'interior-page' }: PageProps) {
  // A fetched equipment or organization name can arrive after route navigation.
  useEffect(() => {
    document.title = `${title} | MedaNet`
  }, [title])

  return (
    <article className={`wrap ${className}`}>
      <h1>{title}</h1>
      {children}
    </article>
  )
}

export function PageSection({ id, title, children }: SectionProps) {
  // A deep link may point to a section that only mounts after the query.
  useEffect(() => {
    if (window.location.hash === '#' + id) focusSection(id)
  }, [id])

  return (
    <section className="page-section" id={id} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      {children}
    </section>
  )
}

export function focusSection(id: string) {
  const section = document.getElementById(id)
  if (!section) return false
  if (document.activeElement !== section) {
    section.scrollIntoView()
    section.setAttribute('tabindex', '-1')
    section.focus({ preventScroll: true })
  }
  return true
}

export function PartnerLink({ partnerId }: { partnerId?: string }) {
  return partnerId
    ? <Link className="text-link" to={`/partners/${encodeURIComponent(partnerId)}`}>View partner</Link>
    : <Link className="text-link" to="/partners">Partner directory</Link>
}
