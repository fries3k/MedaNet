import PageLayout from '../components/PageLayout'
import SectionNav from '../components/SectionNav'

export default function Resources() {
  return (
    <PageLayout title="Resources">
      <SectionNav label="Resource pages" links={[
        ['/resources/faq', 'FAQ'], ['/resources/guides', 'Helpful guides'], ['/partners', 'Partner directory'],
      ]} />
    </PageLayout>
  )
}
