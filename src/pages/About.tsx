import { Link, Navigate, useLocation } from 'react-router'
import PageLayout, { PageSection } from '../components/PageLayout'
import SectionNav, { type SectionLink } from '../components/SectionNav'

const sections = [
  ['our-mission', 'Our mission'],
  ['how-medanet-works', 'How MedaNet works'],
  ['become-a-lending-partner', 'Become a lending partner'],
]
const links: SectionLink[] = sections.map(([id, title]) => [`#${id}`, title])

export default function About() {
  const { hash } = useLocation()
  if (hash === '#contact') return <Navigate to="/contact" replace />

  return (
    <PageLayout title="About MedaNet">
      <SectionNav label="About sections" links={[...links, ['/contact', 'Contact']]} />

      <PageSection id="our-mission" title="Our mission">
        <p>
          A walker can sit unused in one home while a family nearby needs it for a month.
          MedaNet connects both households through a local organization that checks the
          equipment and arranges each loan.
        </p>
        <p>
          Our goal is to make short-term medical equipment easier to access across Bosnia
          and Herzegovina, and to put unused items back into circulation.
        </p>
      </PageSection>

      <PageSection id="how-medanet-works" title="How MedaNet works">
        <ol>
          <li><strong>Find an item.</strong> Browse equipment by city and see what is available.</li>
          <li><strong>Request dates.</strong> Choose when you need it and wait for the partner to confirm.</li>
          <li><strong>Pick up and return.</strong> Collect the item from the partner and return it on time.</li>
        </ol>
        <p>
          Every item is checked and managed by a local lending partner, so borrowers never
          have to deal with strangers directly.
        </p>
        <Link className="text-link" to="/equipment">Browse equipment</Link>
      </PageSection>

      <PageSection id="become-a-lending-partner" title="Become a lending partner">
        <p>
          Are you a charity, health center or community organization that can store,
          check and lend equipment? Join our lending network.
        </p>
        <ul>
          <li>Manage your own equipment stock and loans in one dashboard</li>
          <li>Receive donations and temporary loans from people in your city</li>
          <li>Help families in your community get the equipment they need</li>
        </ul>
        <p>To apply, create an account and send your organization details from Account Settings.</p>
        <Link className="text-link" to="/account/settings#partner-application">Apply to become a partner</Link>
      </PageSection>
    </PageLayout>
  )
}
