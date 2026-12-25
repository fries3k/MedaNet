import { Link } from 'react-router'
import Icon from '../../components/Icon'
import { offer } from '../../navigation'
import { offerPhoto } from './photos'

export default function OfferFeature() {
  return (
    <section className="offer-feature">
      {offerPhoto && <img src={offerPhoto} alt="" loading="lazy" />}
      <div className="offer-copy">
        <h2>Have equipment to share?</h2>
        <dl>
          <dt>Donate it</dt>
          <dd>Give an item permanently to a local lending partner.</dd>
          <dt>Lend it temporarily</dt>
          <dd>Keep ownership and agree on a date to get it back.</dd>
        </dl>
        <Link className="btn" to={offer}>Offer equipment <Icon name="arrow" /></Link>
      </div>
    </section>
  )
}
