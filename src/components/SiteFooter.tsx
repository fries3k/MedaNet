import { Link } from 'react-router'
import Brand from './Brand'
import { catalog, offer, partnerApplication } from '../navigation'

const groups: { title: string, links: [string, string][] }[] = [
  {
    title: 'Explore',
    links: [
      [catalog, 'Borrow equipment'],
      [offer, 'Offer equipment'],
      ['/community', 'Community'],
    ],
  },
  {
    title: 'Help',
    links: [
      ['/resources/faq', 'FAQ'],
      ['/borrow/how-it-works', 'Borrowing guide'],
      ['/partners', 'Partner directory'],
      ['/contact', 'Contact us'],
    ],
  },
  {
    title: 'About',
    links: [
      ['/about', 'About MedaNet'],
      [partnerApplication, 'Become a lending partner'],
    ],
  },
]

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-inner">
        <Brand />
        {groups.map(({ title, links }) => (
          <nav key={title} aria-label={`Footer ${title.toLowerCase()}`}>
            <h2>{title}</h2>
            {links.map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}
          </nav>
        ))}
      </div>
      <div className="wrap footer-base">
        <span>© {new Date().getFullYear()} MedaNet</span>
        <Link to="/terms">Loan terms</Link>
        <Link to="/privacy">Privacy</Link>
      </div>
    </footer>
  )
}
