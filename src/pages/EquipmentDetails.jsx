import PageLayout, { PageSection, PartnerLink } from '../components/PageLayout'

export default function EquipmentDetails({ partnerId }) {
  return (
    <PageLayout title="Equipment details">
      <div className="detail-layout">
        <PageSection id="images" title="Equipment photos" />
        <PageSection id="information" title="Equipment information"><PartnerLink partnerId={partnerId} /></PageSection>
      </div>
    </PageLayout>
  )
}
