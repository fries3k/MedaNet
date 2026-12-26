import { useState } from 'react'
import { Link, useParams } from 'react-router'
import PageLayout, { PageSection } from '../components/PageLayout'
import PublicStatus from '../components/PublicStatus'
import { useAccounts } from '../components/Accounts'
import { catalog, offer } from '../navigation'

export function PartnerProfile() {
  const { id } = useParams()
  const { partners, directoryLoading, directoryError } = useAccounts()
  const partner = partners.find(item => String(item.id) === id)

  if (directoryLoading || directoryError) {
    return <PageLayout title="Partner directory"><PublicStatus error={directoryError} /></PageLayout>
  }
  if (!partner) {
    return (
      <PageLayout title="Partner not found">
        <p>We couldn't find this organization.</p>
        <Link className="text-link" to="/partners">Back to partner directory</Link>
      </PageLayout>
    )
  }

  return (
    <PageLayout title={partner.name}>
      <p>{partner.description}</p>

      <PageSection id="pickup" title="Pickup and contact">
        <dl className="partner-details">
          <dt>City / service area</dt>
          <dd>{partner.city}</dd>
          <dt>Address</dt>
          <dd>{partner.address}</dd>
          <dt>Pickup point</dt>
          <dd>{partner.pickup}</dd>
          <dt>Opening hours</dt>
          <dd>{partner.hours}</dd>
          <dt>Phone</dt>
          <dd><a className="text-link" href={`tel:${partner.phone.replaceAll(' ', '')}`}>{partner.phone}</a></dd>
          <dt>Email</dt>
          <dd><a className="text-link" href={`mailto:${partner.email}`}>{partner.email}</a></dd>
          <dt>Delivery</dt>
          <dd>{partner.delivery ? 'Delivery by arrangement' : 'Pickup only'}</dd>
        </dl>
      </PageSection>

      <PageSection id="equipment" title="Equipment accepted">
        <ul>
          {partner.categories.map((category) => <li key={category}>{category}</li>)}
        </ul>
        <p>
          <Link className="text-link" to={catalog + '?partner=' + encodeURIComponent(partner.id)}>Browse equipment</Link>
          {' · '}
          <Link className="text-link" to={offer}>Offer equipment</Link>
        </p>
      </PageSection>

      <Link className="text-link" to="/partners">← Back to partner directory</Link>
    </PageLayout>
  )
}

export default function Partners() {
  const { partners, directoryLoading, directoryError } = useAccounts()
  const cities = [...new Set(partners.map(partner => partner.city))]
  const [city, setCity] = useState('all')
  if (directoryLoading || directoryError) {
    return <PageLayout title="Partner directory"><PublicStatus error={directoryError} /></PageLayout>
  }
  const shown = city === 'all' ? partners : partners.filter((partner) => partner.city === city)

  return (
    <PageLayout title="Partner directory">
      <p>Local organizations that check, lend and collect medical equipment. Choose your city to find a partner near you.</p>

      <label className="faq-search">
        <span>City</span>
        <select value={city} onChange={(event) => setCity(event.target.value)}>
          <option value="all">All cities</option>
          {cities.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>

      <PageSection id="organizations" title={`Organizations (${shown.length})`}>
        {!shown.length && <p>No matching organizations found.</p>}
        <div className="resource-grid">
          {shown.map((partner) => (
            <Link key={partner.id} className="resource-card" to={`/partners/${encodeURIComponent(partner.id)}`}>
              <p className="partner-city">{partner.city}</p>
              <h3>{partner.name}</h3>
              <p>{partner.categories.join(', ')}</p>
              <p>{partner.hours}</p>
            </Link>
          ))}
        </div>
      </PageSection>

      <PageSection id="join" title="Want to join the network?">
        <p>Does your organization lend equipment or have space to start? We would love to hear from you.</p>
        <Link className="text-link" to="/about#become-a-lending-partner">Become a lending partner</Link>
      </PageSection>
    </PageLayout>
  )
}
