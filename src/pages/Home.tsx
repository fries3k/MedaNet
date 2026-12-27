import { Link } from 'react-router'
import Hero from './home/Hero'
import BorrowingSteps from './home/BorrowingSteps'
import OfferFeature from './home/OfferFeature'
import LocationBanner from './home/LocationBanner'
import Icon from '../components/Icon'
import walker from '../assets/home/pexels-rdne-6647036.webp'
import useEntrance from './home/useEntrance'
import { partnerApplication } from '../navigation'

export default function Home() {
  const photo = useEntrance<HTMLDivElement>()
  return (
    <div className="wrap home">
      <Hero />
      <BorrowingSteps />
      <OfferFeature />
      <LocationBanner />

      <section className="mission">
        <div>
          <h2>Why MedaNet exists</h2>
          <p>A walker sitting unused in one home could help someone nearby move more independently.</p>
          <p>MedaNet connects people through local lending partners, helping medical equipment reach the people who need it.</p>
          <details>
            <summary>How equipment gets reused</summary>
            <p>A partner receives a donation or temporary loan, checks the item and cleans it. They arrange pickup with a borrower and inspect it again after return.</p>
          </details>
          <Link className="text-link" to="/about#our-mission">About MedaNet <Icon name="arrow" /></Link>
        </div>
        <div className="mission-art" ref={photo}>
          <div className="mission-photo">
            <img src={walker} alt="A person loading a folded walker into a vehicle." width="1560" height="1040" loading="lazy" />
          </div>
          <svg viewBox="0 0 160 100" fill="none" aria-hidden="true">
            <path pathLength="1" d="M3 37C28 77 97 95 106 60C114 29 48 42 72 76C86 96 135 88 157 69" />
          </svg>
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
        <Link className="text-link" to={partnerApplication}>Become a lending partner <Icon name="arrow" /></Link>
      </section>
    </div>
  )
}
