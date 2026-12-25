import { Link } from 'react-router'

export type SectionLink = [to: string, text: string]

type SectionNavProps = { label: string, links: SectionLink[] }

export default function SectionNav({ label, links }: SectionNavProps) {
  return (
    <nav className="section-nav" aria-label={label}>
      {links.map(([to, text]) => <Link key={to} to={to}>{text}</Link>)}
    </nav>
  )
}
