import { Link } from 'react-router'
import hero from '../../assets/homecoming.webp'
import Icon from '../../components/Icon'
import { catalog, offer } from '../../navigation'

export default function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <img className="hero-photo" src={hero} alt="A wheelchair user and a family member chatting outside their home." fetchPriority="high" width="1536" height="1024" />
      <div className="wrap hero-inner">
        <div className="hero-copy">
          <h1 id="hero-title">Need a wheelchair<br /> for <span className="ink-underline">a few weeks<svg viewBox="0 0 240 14" preserveAspectRatio="none" aria-hidden="true"><path d="M3 10Q94 -1 234 6Q141 5 5 13Z" fill="currentColor" /></svg></span>?</h1>
          <p>Borrow wheelchairs, walkers and other medical equipment through local organizations across Bosnia and Herzegovina.</p>
          <div className="actions">
            <Link className="btn" to={catalog}>Borrow equipment <Icon name="arrow" /></Link>
            <Link className="text-link" to={offer}>Offer equipment</Link>
          </div>
        </div>
      </div>
    </section>
  )
}
