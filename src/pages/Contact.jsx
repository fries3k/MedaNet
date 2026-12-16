import { Link } from 'react-router'
import PageLayout, { PageSection } from '../components/PageLayout'
import Icon from '../components/Icon'

export default function Contact() {
  return (
    <PageLayout title="Contact us">
      <div className="contact-paths">
        <PageSection id="partner-contact" title="Pickups, returns and offers">
          <p>Contact the organization handling your loan or offer. Find its contact details in the partner directory.</p>
          <Link className="text-link" to="/partners">Find a lending partner <Icon name="arrow" /></Link>
        </PageSection>
        <PageSection id="general-questions" title="General questions">
          <p>For help getting started with MedaNet, visit our frequently asked questions about borrowing and sharing equipment.</p>
          <Link className="text-link" to="/resources/faq">Read the FAQs <Icon name="arrow" /></Link>
        </PageSection>
      </div>
    </PageLayout>
  )
}
