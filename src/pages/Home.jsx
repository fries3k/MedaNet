import { Link } from 'react-router'
import Hero from './home/Hero'
import BorrowingSteps from './home/BorrowingSteps'
import OfferFeature from './home/OfferFeature'
import LocationBanner from './home/LocationBanner'
import Icon from '../components/Icon'
import homecoming from '../assets/homecoming.webp'
import { partnerSection } from '../navigation'

export default function Home() {
  return (
    <div className="wrap home">
      <Hero />
      <div className="partner-strip">
        <p>Local partners check each item and arrange pickup and returns.</p>
        <Link className="text-link" to="/partners">Find a lending partner <Icon name="arrow" /></Link>
      </div>

      <BorrowingSteps />
      <OfferFeature />
      <LocationBanner />

      <section className="mission">
        <div>
          <h2>Why MedaNet exists</h2>
          <p>A walker sitting unused in one home could help a family nearby. MedaNet connects them through local lending partners.</p>
          <details>
            <summary>How equipment gets reused</summary>
            <p>A partner receives a donation or temporary loan, checks the item and cleans it. They arrange pickup with a borrower and inspect it again after return.</p>
          </details>
          <Link className="text-link" to="/about#our-mission">About MedaNet <Icon name="arrow" /></Link>
        </div>
        <img src={homecoming} alt="Two women talking outside a home, one seated in a wheelchair." loading="lazy" />
      </section>

      <section className="partner-invitation">
        <div>
          <h2>Join our lending network</h2>
          <p>Does your organization lend equipment or have space to start? Help people in your area find what they need.</p>
        </div>
        <ul>
          <li>Review donated and loaned items</li>
          <li>Manage requests and availability</li>
          <li>Coordinate pickup and returns</li>
        </ul>
        <Link className="text-link" to={partnerSection}>How to become a partner <Icon name="arrow" /></Link>
      </section>
    </div>
  )
}
