import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import Icon from '../../components/Icon'
import { catalog } from '../../navigation'
import temporaryMap from '../../assets/location-map.webp'

export default function LocationBanner() {
  const banner = useRef<HTMLElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!('IntersectionObserver' in window)) {
      setVisible(true)
      return
    }

    // Watch just the map and stop after its first entrance into the viewport.
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true)
        observer.disconnect()
      }
    }, { threshold: 0.15 })

    if (banner.current) observer.observe(banner.current)
    return () => observer.disconnect()
  }, [])

  return (
    <section ref={banner} className="location-banner" aria-labelledby="location-title">
      <img className="location-map" src={temporaryMap} alt="" loading="lazy" />
      <div className={visible ? 'map-pins is-visible' : 'map-pins'} aria-hidden="true">
        <span className="map-pin" />
        <span className="map-pin" />
        <span className="map-pin" />
        <span className="map-pin" />
      </div>
      <div className="location-content">
        <h2 id="location-title">What’s available near you?</h2>
        <Link className="btn" to={catalog}><Icon name="pin" /> Search by location</Link>
      </div>
    </section>
  )
}
