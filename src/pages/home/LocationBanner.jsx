import { Link } from 'react-router'
import Icon from '../../components/Icon'
import { catalog } from '../../navigation'
import temporaryMap from '../../assets/location-map.webp'

export default function LocationBanner() {
  return (
    <section className="location-banner" style={{ backgroundImage: `url(${temporaryMap})` }} aria-labelledby="location-title">
      <div className="wrap location-content">
        <h2 id="location-title">What’s available near you?</h2>
        <Link className="btn" to={catalog}><Icon name="pin" /> Search by location</Link>
      </div>
    </section>
  )
}
