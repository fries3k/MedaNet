import { Link } from 'react-router'

export default function PageLayout({ title, children }) {
  return (
    <article className="wrap interior-page">
      <h1>{title}</h1>
      {children}
    </article>
  )
}

export function PageSection({ id, title, children }) {
  return (
    <section className="page-section" id={id} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      {children}
    </section>
  )
}

export function PartnerLink({ partnerId }) {
  return partnerId
    ? <Link className="text-link" to={`/partners/${encodeURIComponent(partnerId)}`}>View partner</Link>
    : <Link className="text-link" to="/partners">Partner directory</Link>
}
