import { Link } from 'react-router'
import hero from '../../assets/hero.webp'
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
          alt="A wheelchair user and companion crossing a street at sunset."
          fetchPriority="high"
          width="765"
          height="956"
        />
      </div>
    </section>
  )
}
