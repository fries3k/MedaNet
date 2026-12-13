import { Link } from 'react-router'
import PageLayout, { PageSection } from '../components/PageLayout'

export default function Equipment() {
  return (
    <PageLayout title="Borrow equipment">
      <Link className="text-link" to="/borrow/how-it-works">How borrowing works</Link>
      <div className="catalog-layout">
        <aside aria-label="Equipment filters"><PageSection id="filters" title="Filters" /></aside>
        <PageSection id="results" title="Equipment results" />
      </div>
    </PageLayout>
  )
}
