import { Link } from 'react-router'
import PageLayout, { PageSection } from '../components/PageLayout'
import Icon from '../components/Icon'

export default function Contact() {
  return (
    <PageLayout title="Contact us" className="contact-page">
      <p className="mt-3 text-lg">Need to change a pickup time or ask about borrowing equipment?</p>

      <div className="mt-10 grid items-start gap-9 md:grid-cols-[1.35fr_1fr] md:gap-[7%]">
        <div className="contact-paths">
          <PageSection id="partner-contact" title="Pickups, returns and offers">
            <p>For a specific loan or offer, contact the partner handling it. You’ll find their phone number, email and opening hours in the directory.</p>
            <Link className="text-link" to="/partners">Find your lending partner <Icon name="arrow" /></Link>
          </PageSection>
          <PageSection id="general-questions" title="General questions">
            <p>Our FAQs cover how long you can borrow an item, what to do if it breaks and how to offer equipment.</p>
            <Link className="text-link" to="/resources/faq">Read the FAQs <Icon name="arrow" /></Link>
          </PageSection>
        </div>

        <section className="rounded-2xl bg-mint p-6 lg:p-9" aria-labelledby="contact-details">
          <h2 id="contact-details">MedaNet support</h2>
          <dl className="my-6 grid gap-5">
            <div>
              <dt className="font-bold text-forest">Email</dt>
              <dd className="wrap-anywhere">hello@medanet.example</dd>
            </div>
            <div>
              <dt className="font-bold text-forest">Office hours</dt>
              <dd>Monday–Friday, 9 am–5 pm <span className="block text-sm">Sarajevo local time</span></dd>
            </div>
            <div>
              <dt className="font-bold text-forest">Service area</dt>
              <dd>Bosnia and Herzegovina</dd>
            </div>
          </dl>
          <p className="border-t border-[#bedad4] pt-4 text-sm">
            <strong>Demo only.</strong> These details are examples. This address can’t receive email.
          </p>
        </section>
      </div>
    </PageLayout>
  )
}
