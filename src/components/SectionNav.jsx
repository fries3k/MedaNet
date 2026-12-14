import { Link } from 'react-router'

export default function SectionNav({ label, links }) {
  return (
    <nav className="section-nav" aria-label={label}>
      {links.map(([to, text]) => <Link key={to} to={to}>{text}</Link>)}
    </nav>
  )
}
