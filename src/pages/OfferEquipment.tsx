import type { ChangeEvent, FormEvent } from 'react'
import type { Contact, User } from '../types/accounts'
import type { OfferForm } from '../types/lending'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import Icon from '../components/Icon'
import deliveryTruck from '../assets/undraw_delivery-truck_mjui.svg'
import { makeOffer } from '../navigation'
import './OfferEquipment.css'
import PageLayout, { PageSection, PartnerLink } from '../components/PageLayout'
import { createOffer } from '../data/offers'
import { day } from '../data/dates'
import PublicStatus from '../components/PublicStatus'
import { useAccounts } from '../components/Accounts'

const contactFields: [keyof Contact, string, string][] = [
  ['name', 'Full name', 'text'], ['email', 'Email', 'email'], ['phone', 'Phone number', 'tel'],
]

type DetailKey = 'name' | 'model' | 'size' | 'accessories' | 'faults' | 'missingParts'
const details: [DetailKey, string, 'text' | 'textarea', boolean, string][] = [
  ['name', 'Equipment name', 'text', true, 'e.g. Folding wheelchair'],
  ['model', 'Model', 'text', false, 'e.g. Standard'],
  ['size', 'Size', 'text', false, 'e.g. Adult'],
  ['accessories', 'Included accessories', 'textarea', false, 'e.g. Footrests, cushion'],
  ['faults', 'Known faults', 'textarea', false, 'Describe faults or write None'],
  ['missingParts', 'Missing parts', 'textarea', false, 'Describe missing parts or write None']
]

function emptyForm(user: User | null): OfferForm {
  return {
    type: 'donation', partnerId: '', name: '', category: '', condition: 'Good',
    model: '', size: '', accessories: '', faults: '', missingParts: '', photo: null, sharePhoto: false,
    availableFrom: day(), ownerDeadline: day(45), collectionPlan: '',
    contact: { name: user?.name || '', email: user?.email || '', phone: user?.phone || '' }
  }
}

export default function OfferEquipment() {
  const { hash } = useLocation()
  if (hash === '#make-an-offer') return <Navigate to={makeOffer} replace />

  return (
    <article className="offer-overview">
      <header className="bg-mint">
        <div className="wrap grid max-w-[1060px] items-center gap-8 py-12 md:grid-cols-[1.6fr_1fr] md:py-16">
          <div>
            <h1 className="mb-4 font-sans text-4xl md:text-[2.75rem]">Offer equipment</h1>
            <p className="max-w-[50ch] leading-relaxed">
              Have equipment you no longer need? Donate it permanently or lend it temporarily
              through a local partner. Every item is checked before lending.
            </p>
          </div>
          <img src={deliveryTruck} alt="" className="w-full max-w-72 justify-self-center md:max-w-96" />
        </div>
      </header>

      <PageSection id="how-it-works" title="How it works">
        <ol role="list" className="offer-steps">
          {[
            ['Choose a partner', 'Choose how to offer your item, then select a local organization and category.'],
            ['Describe equipment', 'Enter the condition, accessories and any faults.'],
            ['Wait for review', 'If the partner accepts your offer, they will arrange the handover with you.']
          ].map(([title, description], index) => (
            <li key={title}>
              <span aria-hidden="true">{index + 1}</span>
              <h3 className="mb-2 font-sans text-xl">{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ol>
      </PageSection>

      <PageSection id="accepted-equipment" title="Accepted equipment">
        <p>
          Our partners accept wheelchairs, walkers, crutches, bathroom aids, shower chairs,
          hospital beds and patient lifts. Categories vary by partner.
        </p>
        <p>
          A submitted offer is not immediately published. Partners must receive, inspect,
          clean and publish equipment before it appears as borrowable stock.
        </p>
        <PartnerLink />
      </PageSection>

      <div className="py-12 text-center md:py-16">
        <Link className="btn" to={makeOffer}>Make an offer <Icon name="arrow" /></Link>
      </div>
    </article>
  )
}

export function MakeOffer() {
  const { user, partners, directoryLoading, directoryError } = useAccounts()
  const [form, setForm] = useState(() => emptyForm(user))
  const [error, setError] = useState('')
  const [createdOffer, setCreatedOffer] = useState(false)
  const [saving, setSaving] = useState(false)
  const submitting = useRef(false)
  const [preview, setPreview] = useState('')
  useEffect(() => {
    const url = form.photo ? URL.createObjectURL(form.photo) : ''
    setPreview(url)
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [form.photo])

  const partner = partners.find(row => row.id === form.partnerId)
  const categories = partner?.categories || []

  function changeField(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    const { name, value } = event.target
    if (name === 'type') {
      if (value !== 'donation' && value !== 'temporary') return
      setForm(previous => ({ ...previous, type: value }))
    } else {
      setForm(previous => ({ ...previous, [name]: value }))
    }
    setError('')
  }

  function changePartner(event: ChangeEvent<HTMLSelectElement>) {
    const partnerId = event.target.value
    setForm(previous => ({ ...previous, partnerId, category: '' }))
    setError('')
  }

  function changeContact(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target
    setForm(previous => ({ ...previous, contact: { ...previous.contact, [name]: value } }))
    setError('')
  }

  function changePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null
    if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size || file.size > 204800)) {
      setError('Use a JPG, PNG or WebP photo up to 200 KB.')
      setForm(previous => ({ ...previous, sharePhoto: false, photo: null }))
      event.target.value = ''
      return
    }
    setError('')
    setForm(previous => ({ ...previous, sharePhoto: false, photo: file }))
  }

  async function submitOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return
    submitting.current = true
    setSaving(true)
    setError('')
    try {
      await createOffer(form)
      setCreatedOffer(true)
      setForm(emptyForm(user))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the offer.')
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }

  return (
    <PageLayout title="Make an offer" className="accounts settings-page">
      <div className="account-panel">
        {!user ? (
          <div>
            <h2>Sign in to offer equipment</h2>
            <p className="mt-3 text-muted">Sign in to send and track your contribution.</p>
            <Link to="/sign-in" state={{ from: makeOffer }}
              className="btn mt-5">
              Sign in
            </Link>
          </div>
        ) : createdOffer ? (
          <div role="status">
            <h2>Equipment offer submitted successfully!</h2>
            <p className="mt-3 text-muted">
              Your offer is pending partner review. You can follow its progress in My Activity.
            </p>
            <Link to="/account/activity?tab=contributions"
              className="btn mt-5">
              View my contributions
            </Link>
          </div>
        ) : directoryLoading || directoryError ? (
          <PublicStatus error={directoryError} />
        ) : !partners.length ? (
          <p>No lending partners are listed yet.</p>
        ) : (
          <form inert={saving} onSubmit={submitOffer} className="account-form">
            <p className="wide">Complete the form. Fields marked * are required.</p>

            <div>
              <label htmlFor="offer-type" className="mb-1.5">Offer type *</label>
              <select id="offer-type" name="type" value={form.type} onChange={changeField} required>
                <option value="donation">Donate permanently</option>
                <option value="temporary">Lend temporarily</option>
              </select>
            </div>

            <div>
              <label htmlFor="offer-partner" className="mb-1.5">Partner organization *</label>
              <select id="offer-partner" value={form.partnerId} onChange={changePartner} required>
                <option value="">Select a partner</option>
                {partners.map(row => <option key={row.id} value={row.id}>{row.name} — {row.city}</option>)}
              </select>
            </div>
            {partner && (
              <div className="wide text-sm text-muted">
                <p>{partner.description}</p>
                <div className="mt-2"><PartnerLink partnerId={partner.id} /></div>
              </div>
            )}

            <div>
              <label htmlFor="offer-category" className="mb-1.5">Category *</label>
              <select id="offer-category" name="category" value={form.category} onChange={changeField}
                className="disabled:opacity-60" disabled={!partner} required>
                <option value="">Select a category</option>
                {categories.map(value => <option key={value} value={value}>{value}</option>)}
              </select>
            </div>

            <div>
              <label htmlFor="offer-condition" className="mb-1.5">Condition *</label>
              <select id="offer-condition" name="condition" value={form.condition} onChange={changeField} required>
                {['Excellent', 'Very good', 'Good', 'Fair', 'Needs repair'].map(value =>
                  <option key={value} value={value}>{value}</option>
                )}
              </select>
            </div>

            {details.map(([key, label, type, required, placeholder]) => (
              <div key={key} className={type === 'textarea' || key === 'size' ? 'wide' : undefined}>
                <label htmlFor={`offer-${key}`} className="mb-1.5">
                  {label}{required ? ' *' : ''}
                </label>
                {type === 'textarea' ? (
                  <textarea id={`offer-${key}`} name={key} value={form[key]}
                    onChange={changeField} required={required} placeholder={placeholder} rows={3} />
                ) : (
                  <input id={`offer-${key}`} name={key} type="text" value={form[key]}
                    onChange={changeField} required={required} placeholder={placeholder} />
                )}
              </div>
            ))}

            <div className="wide">
              <label htmlFor="offer-photo" className="mb-1.5">Equipment photo (optional)</label>
              <input id="offer-photo" type="file" accept="image/jpeg,image/png,image/webp"
                onChange={changePhoto} />
              <p className="mt-2 text-xs text-muted">JPG, PNG or WebP; maximum 200 KB.</p>
              {form.photo && <label className="check-line mt-2">
                <input type="checkbox" checked={form.sharePhoto}
                  onChange={event => setForm({ ...form, sharePhoto: event.target.checked })} />
                I allow this photo to appear publicly once the equipment is accepted and published.
              </label>}
              {preview && (
                <img src={preview} alt="Equipment offer preview"
                  className="mt-3 h-40 w-full rounded-lg bg-gray-100 object-contain" />
              )}
            </div>

            {form.type === 'temporary' && (
              <div className="wide account-form border-t border-rule pt-6">
                <h2 className="wide">Temporary lending details</h2>
                <p className="wide text-muted">
                  Confirm when the item is available and when you need it returned.
                </p>
                <div>
                  <label htmlFor="offer-from" className="mb-1.5">Available from *</label>
                  <input id="offer-from" type="date" name="availableFrom" min={day()}
                    value={form.availableFrom} onChange={changeField} required />
                </div>
                <div>
                  <label htmlFor="offer-deadline" className="mb-1.5">Owner return deadline *</label>
                  <input id="offer-deadline" type="date" name="ownerDeadline"
                    min={form.availableFrom ? day(1, form.availableFrom) : day(1)}
                    value={form.ownerDeadline} onChange={changeField} required />
                </div>
                <div className="wide">
                  <label htmlFor="offer-collection" className="mb-1.5">Collection plan *</label>
                  <textarea id="offer-collection" name="collectionPlan" value={form.collectionPlan}
                    onChange={changeField} required rows={3}
                    placeholder="e.g. I will collect it from the partner reception." />
                </div>
              </div>
            )}

            <div className="wide account-form border-t border-rule pt-6">
              <h2 className="wide">Contact information</h2>
              <p className="wide text-muted">
                The partner may use these details to arrange equipment handover.
              </p>
              {contactFields.map(
                ([key, label, type]) => (
                  <div key={key}>
                    <label htmlFor={`offer-contact-${key}`} className="mb-1.5">{label} *</label>
                    <input id={`offer-contact-${key}`} name={key} type={type} value={form.contact[key]}
                      onChange={changeContact} required />
                  </div>
                )
              )}
            </div>

            {error && <p role="alert" className="wide">{error}</p>}
            <div className="wide">
              <button type="submit" disabled={saving} className="btn">Submit equipment offer</button>
            </div>
            <p className="wide text-sm text-muted">
              A partner must review, receive and inspect the item before making it available to borrowers.
            </p>
          </form>
        )}
      </div>
    </PageLayout>
  )
}
