import type { ReactNode } from 'react'
import { Link } from 'react-router'

type PageProps = { title: string, children: ReactNode }
type SectionProps = { id: string, title: string, children?: ReactNode }

export default function PageLayout({ title, children }: PageProps) {
  return (
    <article className="wrap interior-page">
      <h1>{title}</h1>
      {children}
    </article>
  )
}

export function PageSection({ id, title, children }: SectionProps) {
  return (
    <section className="page-section" id={id} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      {children}
    </section>
  )
}

export function PartnerLink({ partnerId }: { partnerId?: string }) {
  return partnerId
    ? <Link className="text-link" to={`/partners/${encodeURIComponent(partnerId)}`}>View partner</Link>
    : <Link className="text-link" to="/partners">Partner directory</Link>
}
