import PageLayout, { PageSection, PartnerLink } from '../components/PageLayout'
import SectionNav from '../components/SectionNav'

const links = [['#how-it-works', 'How it works'], ['#accepted-equipment', 'Accepted equipment'], ['#make-an-offer', 'Make an offer']]

export default function OfferEquipment() {
  return (
    <PageLayout title="Offer equipment">
      <SectionNav label="Offer equipment sections" links={links} />
      <PageSection id="how-it-works" title="How it works" />
      <PageSection id="accepted-equipment" title="Accepted equipment"><PartnerLink /></PageSection>
      <PageSection id="make-an-offer" title="Make an offer" />
    </PageLayout>
  )
}
