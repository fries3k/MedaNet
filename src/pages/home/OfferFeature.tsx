import { Link } from 'react-router'
import Icon from '../../components/Icon'
import { offer } from '../../navigation'

export default function OfferFeature() {
  return (
    <section className="offer-feature">
      <h2>Have equipment to share?</h2>
      <p>Give equipment you no longer use a second life.</p>
      <div className="share-options">
        <div>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 21 4 13C-2 6 6 0 12 6c6-6 14 0 8 7Z" />
          </svg>
          <h3>Donate it</h3>
          <p>Give an item permanently to a local lending partner.</p>
        </div>
        <div>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 5v5h5M3 10a9 9 0 1 1 1 7M12 7v5l3 2" />
          </svg>
          <h3>Lend it temporarily</h3>
          <p>Keep ownership and agree on a date to get it back.</p>
        </div>
      </div>
      <Link className="btn" to={offer}>Offer equipment <Icon name="arrow" /></Link>
    </section>
  )
}
