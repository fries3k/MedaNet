import { Link } from 'react-router'
import hero from '../../assets/field.webp'
import Icon from '../../components/Icon'
import { catalog, offer } from '../../navigation'

export default function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <h1 id="hero-title">Borrow medical equipment close to home</h1>
        <p>Find wheelchairs, walkers and other equipment for short-term use through local organizations across Bosnia and Herzegovina.</p>
        <div className="actions">
          <Link className="btn" to={catalog}>Borrow equipment <Icon name="arrow" /></Link>
          <Link className="text-link" to={offer}>Offer equipment</Link>
        </div>
      </div>
      <div className="hero-photo">
        <img
          src={hero}
          alt="A companion pushing a wheelchair user across a sunlit field."
          fetchPriority="high"
          width="1170"
          height="780"
        />
      </div>
      <div className="partner-strip">
        <p><Icon name="pin" /> Local partners check each item and arrange pickup and returns.</p>
        <Link className="text-link" to="/partners">Find a lending partner <Icon name="arrow" /></Link>
      </div>
    </section>
  )
}
