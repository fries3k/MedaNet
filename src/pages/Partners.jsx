import PageLayout, { PageSection } from '../components/PageLayout'

export function PartnerProfile() {
  return (
    <PageLayout title="Partner profile">
      <PageSection id="pickup" title="Pickup and contact" />
      <PageSection id="equipment" title="Equipment accepted" />
    </PageLayout>
  )
}

export default function Partners() {
  return <PageLayout title="Partner directory"><PageSection id="organizations" title="Organizations" /></PageLayout>
}
