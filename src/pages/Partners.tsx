import { useState } from 'react'
import { Link, useParams } from 'react-router'
import PageLayout, { PageSection } from '../components/PageLayout'
import PublicStatus from '../components/PublicStatus'
import Icon from '../components/Icon'
import { useAccounts } from '../components/Accounts'
import { catalog, offer, partnerApplication } from '../navigation'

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
      <div className="flex flex-col gap-5 rounded-2xl bg-mint p-6 md:flex-row md:items-center md:justify-between md:p-8">
        <p className="max-w-[55ch]">Local organizations that check, lend and collect medical equipment. Choose your city to find a partner near you.</p>
        <label className="grid gap-2 font-bold text-forest md:w-64 md:shrink-0">
          <span className="flex items-center gap-1.5"><Icon name="pin" /> City</span>
          <select className="w-full rounded-lg border border-rule bg-white p-3 font-normal"
            value={city} onChange={(event) => setCity(event.target.value)}>
            <option value="all">All cities</option>
            {cities.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
      </div>

      <PageSection id="organizations" title={`Organizations (${shown.length})`}>
        {!shown.length && <p>No matching organizations found.</p>}
        <div className="mt-6 divide-y divide-rule border-y border-rule">
          {shown.map((partner) => (
            <Link key={partner.id} className="group grid items-center gap-4 py-7 text-base font-normal wrap-anywhere md:grid-cols-[1.4fr_1fr_auto] md:gap-8"
              to={`/partners/${encodeURIComponent(partner.id)}`}>
              <div>
                <span className="inline-block rounded-full bg-petal px-3 py-1 text-sm font-bold">{partner.city}</span>
                <h3 className="mt-3 mb-2 font-sans text-2xl">{partner.name}</h3>
                <span className="text-muted">{partner.categories.join(', ')}</span>
              </div>
              <div>
                <span className="block font-bold">Opening hours</span>
                <span className="text-muted">{partner.hours}</span>
              </div>
              <span className="inline-flex items-center gap-2 font-bold group-hover:underline">View partner <Icon name="arrow" /></span>
            </Link>
          ))}
        </div>
      </PageSection>

      <PageSection id="join" title="Want to join the network?">
        <p>Does your organization lend equipment or have space to start? We would love to hear from you.</p>
        <Link className="text-link" to={partnerApplication}>Become a lending partner <Icon name="arrow" /></Link>
      </PageSection>
    </PageLayout>
  )
}
