import { Link, useSearchParams } from 'react-router'
import PageLayout, { PageSection } from './PageLayout'

// Each tab is a real link so refresh and browser Back preserve the selection.
export default function TabLayout({ title, tabs }: { title: string, tabs: [string, string][] }) {
  const [params] = useSearchParams()
  const active = tabs.find(([key]) => key === params.get('tab')) ?? tabs[0]
  return (
    <PageLayout title={title}>
      <nav className="section-nav" aria-label={`${title} sections`}>
        {tabs.map(([key, label]) => (
          <Link key={key} to={`?tab=${key}`} aria-current={active[0] === key ? 'page' : undefined}>{label}</Link>
        ))}
      </nav>
      <PageSection id={active[0]} title={active[1]} />
    </PageLayout>
  )
}
