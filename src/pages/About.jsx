import { Navigate, useLocation } from 'react-router'
import PageLayout, { PageSection } from '../components/PageLayout'
import SectionNav from '../components/SectionNav'

const sections = [['our-mission', 'Our mission'], ['become-a-lending-partner', 'Become a lending partner']]
const links = sections.map(([id, title]) => [`#${id}`, title])

export default function About() {
  const { hash } = useLocation()
  if (hash === '#contact') return <Navigate to="/contact" replace />

  return (
    <PageLayout title="About MedaNet">
      <SectionNav label="About sections" links={[...links, ['/contact', 'Contact us']]} />
      {sections.map(([id, title]) => <PageSection key={id} id={id} title={title} />)}
    </PageLayout>
  )
}
