import PageLayout, { PageSection } from '../components/PageLayout'
import SectionNav from '../components/SectionNav'

const sections = [['our-mission', 'Our mission'], ['become-a-lending-partner', 'Become a lending partner'], ['contact', 'Contact']]

export default function About() {
  return (
    <PageLayout title="About MedaNet">
      <SectionNav label="About sections" links={sections.map(([id, title]) => [`#${id}`, title])} />
      {sections.map(([id, title]) => <PageSection key={id} id={id} title={title} />)}
    </PageLayout>
  )
}
