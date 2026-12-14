import { Link } from 'react-router'
import Brand from './Brand'
import { catalog, offer } from '../navigation'

const groups = [
  ['Explore', [[catalog, 'Borrow equipment'], [offer, 'Offer equipment'], ['/partners', 'Partner directory']]],
  ['Help', [['/resources/faq', 'FAQ'], ['/borrow/how-it-works', 'Borrowing guide'], ['/about#contact', 'Contact']]],
  ['Information', [['/about', 'About MedaNet'], ['/terms', 'Loan terms'], ['/privacy', 'Privacy']]],
]

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-inner">
        <div className="footer-intro">
          <Brand />
          <p>Community medical equipment lending across Bosnia and Herzegovina.</p>
        </div>
        {groups.map(([title, links]) => (
          <nav key={title} aria-label={`Footer ${title.toLowerCase()}`}>
            <h2>{title}</h2>
            {links.map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}
          </nav>
        ))}
      </div>
    </footer>
  )
}
