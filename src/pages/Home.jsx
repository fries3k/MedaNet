import { Link } from 'react-router'
import Hero from './home/Hero'
import BorrowingSteps from './home/BorrowingSteps'
import OfferFeature from './home/OfferFeature'
import LocationBanner from './home/LocationBanner'
import Icon from '../components/Icon'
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
        <h2>Why MedaNet exists</h2>
        <div>
          <p>A family may need a walker for just a few weeks. Another may have one sitting unused. MedaNet helps local organizations bring that equipment back into use by checking it, arranging loans and taking care of returns.</p>
          <Link className="text-link" to="/about#our-mission">About MedaNet <Icon name="arrow" /></Link>
        </div>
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
