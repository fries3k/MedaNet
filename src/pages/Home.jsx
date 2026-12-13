import { Link } from 'react-router'
import Hero from './home/Hero'
import BorrowingSteps from './home/BorrowingSteps'
import LocationBanner from './home/LocationBanner'
import Icon from '../components/Icon'
import { offer, partnerSection } from '../navigation'
import mission from '../assets/mission.webp'
import contribute from '../assets/contribute.webp'

function EditorialSection({ title, children, to, label, image, tone }) {
  return (
    <section className={`editorial ${tone}`}>
      <div className="wrap editorial-inner">
        <div className="editorial-copy">
          <h2>{title}</h2>
          <p>{children}</p>
          <Link className="text-link" to={to}>{label}<Icon name="arrow" /></Link>
        </div>
        <img loading="lazy" src={image} width="680" height="680" alt="" />
      </div>
    </section>
  )
}

export default function Home() {
  return (
    <>
      <Hero />
      <BorrowingSteps />
      <LocationBanner />
      <EditorialSection title="Our mission" tone="mission" image={mission} to="/about#our-mission" label="About MedaNet">
        A walker can sit unused in one home while a family nearby needs it for a month. MedaNet connects both households through a local organization that checks the equipment and arranges each loan.
      </EditorialSection>
      <EditorialSection title="Have equipment at home?" tone="contribute" image={contribute} to={offer} label="Offer equipment">
        Donate equipment permanently or lend it for a few weeks and get it back through a local partner.
      </EditorialSection>
      <section className="wrap partner-invitation">
        <div>
          <h2>Join our lending network</h2>
          <p>Help people in your area borrow equipment by managing local loans through your organization.</p>
        </div>
        <Link className="text-link" to={partnerSection}>Learn about becoming a partner <Icon name="arrow" /></Link>
      </section>
    </>
  )
}
