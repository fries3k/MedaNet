import type { ChangeEvent, FormEvent } from 'react'
import type { Contact, User } from '../types/accounts'
import type { OfferForm } from '../types/lending'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import PageLayout, { PageSection, PartnerLink } from '../components/PageLayout'
import SectionNav, { type SectionLink } from '../components/SectionNav'
import { createOffer } from '../data/offers'
import { day } from '../data/dates'
import PublicStatus from '../components/PublicStatus'
import { useAccounts } from '../components/Accounts'

const links: SectionLink[] = [
  ['#how-it-works', 'How it works'],
  ['#accepted-equipment', 'Accepted equipment'],
  ['#make-an-offer', 'Make an offer']
]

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
    <PageLayout title="Offer equipment">
      <SectionNav label="Offer equipment sections" links={links} />

      <PageSection id="how-it-works" title="How it works">
        <p className="mt-5 text-gray-600">
          Have equipment you no longer need? Donate it permanently or lend it temporarily
          through a local partner. Every item is checked before lending.
        </p>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            ['1. Describe equipment', 'Enter the condition, accessories and any faults.'],
            ['2. Choose a partner', 'Select a local organization that accepts this category.'],
            ['3. Wait for review', 'The partner reviews your offer and arranges handover.']
          ].map(([title, description]) => (
            <div key={title} className="rounded-xl border border-gray-200 bg-white p-5">
              <h3 className="text-lg font-bold">{title}</h3>
              <p className="mt-3 text-sm text-gray-600">{description}</p>
            </div>
          ))}
        </div>
      </PageSection>

      <PageSection id="accepted-equipment" title="Accepted equipment">
        <div className="mt-5 rounded-xl border border-gray-200 bg-white p-6">
          <p className="text-gray-600">
            Our partners accept wheelchairs, walkers, crutches, bathroom aids, shower chairs,
            hospital beds and patient lifts. Categories vary by partner.
          </p>
          <p className="mt-3 text-sm text-gray-600">
            A submitted offer is not immediately published. Partners must receive, inspect,
            clean and publish equipment before it appears as borrowable stock.
          </p>
          <div className="mt-4"><PartnerLink /></div>
        </div>
      </PageSection>

      <PageSection id="make-an-offer" title="Make an offer">
        <div className="mt-5 rounded-xl border border-gray-200 bg-white p-6">
          {!user ? (
            <div>
              <h3 className="text-xl font-bold">Sign in to offer equipment</h3>
              <p className="mt-3 text-gray-600">Sign in to send and track your contribution.</p>
              <Link to="/sign-in" state={{ from: '/offer-equipment' }}
                className="mt-5 inline-block rounded-lg bg-[#104c42] px-6 py-3 font-semibold text-white">
                Sign in
              </Link>
            </div>
          ) : createdOffer ? (
            <div role="status">
              <h3 className="text-xl font-bold text-green-700">Equipment offer submitted successfully!</h3>
              <p className="mt-3 text-gray-600">
                Your offer is pending partner review. You can follow its progress in My Activity.
              </p>
              <Link to="/account/activity?tab=contributions"
                className="mt-5 inline-block rounded-lg bg-[#104c42] px-6 py-3 font-semibold text-white">
                View my contributions
              </Link>
            </div>
          ) : directoryLoading || directoryError ? (
            <PublicStatus error={directoryError} />
          ) : !partners.length ? (
            <p>No lending partners are listed yet.</p>
          ) : (
            <form inert={saving} onSubmit={submitOffer} className="space-y-6">
              <p className="text-gray-600">Complete the form. Fields marked * are required.</p>

              <div>
                <label htmlFor="offer-type" className="mb-2 block font-semibold">Offer type *</label>
                <select id="offer-type" name="type" value={form.type} onChange={changeField} required
                  className="w-full rounded-lg border border-gray-300 p-3">
                  <option value="donation">Donate permanently</option>
                  <option value="temporary">Lend temporarily</option>
                </select>
              </div>

              <div>
                <label htmlFor="offer-partner" className="mb-2 block font-semibold">Partner organization *</label>
                <select id="offer-partner" value={form.partnerId} onChange={changePartner} required
                  className="w-full rounded-lg border border-gray-300 p-3">
                  <option value="">Select a partner</option>
                  {partners.map(row => <option key={row.id} value={row.id}>{row.name} — {row.city}</option>)}
                </select>
                {partner && (
                  <div className="mt-3 text-sm text-gray-600">
                    <p>{partner.description}</p>
                    <div className="mt-2"><PartnerLink partnerId={partner.id} /></div>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="offer-category" className="mb-2 block font-semibold">Category *</label>
                <select id="offer-category" name="category" value={form.category} onChange={changeField}
                  disabled={!partner} required
                  className="w-full rounded-lg border border-gray-300 p-3 disabled:bg-gray-100">
                  <option value="">Select a category</option>
                  {categories.map(value => <option key={value} value={value}>{value}</option>)}
                </select>
              </div>

              <div>
                <label htmlFor="offer-condition" className="mb-2 block font-semibold">Condition *</label>
                <select id="offer-condition" name="condition" value={form.condition} onChange={changeField} required
                  className="w-full rounded-lg border border-gray-300 p-3">
                  {['Excellent', 'Very good', 'Good', 'Fair', 'Needs repair'].map(value =>
                    <option key={value} value={value}>{value}</option>
                  )}
                </select>
              </div>

              {details.map(([key, label, type, required, placeholder]) => (
                <div key={key}>
                  <label htmlFor={`offer-${key}`} className="mb-2 block font-semibold">
                    {label}{required ? ' *' : ''}
                  </label>
                  {type === 'textarea' ? (
                    <textarea id={`offer-${key}`} name={key} value={form[key]}
                      onChange={changeField} required={required} placeholder={placeholder} rows={2}
                      className="w-full rounded-lg border border-gray-300 p-3" />
                  ) : (
                    <input id={`offer-${key}`} name={key} type="text" value={form[key]}
                      onChange={changeField} required={required} placeholder={placeholder}
                      className="w-full rounded-lg border border-gray-300 p-3" />
                  )}
                </div>
              ))}

              <div>
                <label htmlFor="offer-photo" className="mb-2 block font-semibold">Equipment photo (optional)</label>
                <input id="offer-photo" type="file" accept="image/jpeg,image/png,image/webp"
                  onChange={changePhoto} className="w-full rounded-lg border border-gray-300 p-3" />
                <p className="mt-2 text-xs text-gray-500">JPG, PNG or WebP; maximum 200 KB.</p>
                {form.photo && <label className="mt-2 flex items-start gap-2 text-sm">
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
                <div className="space-y-5 rounded-xl bg-[#eef5f0] p-5">
                  <h3 className="text-lg font-bold">Temporary lending details</h3>
                  <p className="text-sm text-gray-600">
                    Confirm when the item is available and when you need it returned.
                  </p>
                  <div>
                    <label htmlFor="offer-from" className="mb-2 block font-semibold">Available from *</label>
                    <input id="offer-from" type="date" name="availableFrom" min={day()}
                      value={form.availableFrom} onChange={changeField} required
                      className="w-full rounded-lg border border-gray-300 bg-white p-3" />
                  </div>
                  <div>
                    <label htmlFor="offer-deadline" className="mb-2 block font-semibold">Owner return deadline *</label>
                    <input id="offer-deadline" type="date" name="ownerDeadline"
                      min={form.availableFrom ? day(1, form.availableFrom) : day(1)}
                      value={form.ownerDeadline} onChange={changeField} required
                      className="w-full rounded-lg border border-gray-300 bg-white p-3" />
                  </div>
                  <div>
                    <label htmlFor="offer-collection" className="mb-2 block font-semibold">Collection plan *</label>
                    <textarea id="offer-collection" name="collectionPlan" value={form.collectionPlan}
                      onChange={changeField} required rows={3}
                      placeholder="e.g. I will collect it from the partner reception."
                      className="w-full rounded-lg border border-gray-300 bg-white p-3" />
                  </div>
                </div>
              )}

              <div className="space-y-5 border-t border-gray-200 pt-6">
                <h3 className="text-xl font-bold">Contact information</h3>
                <p className="text-sm text-gray-600">
                  The partner may use these details to arrange equipment handover.
                </p>
                {contactFields.map(
                  ([key, label, type]) => (
                    <div key={key}>
                      <label htmlFor={`offer-contact-${key}`} className="mb-2 block font-semibold">{label} *</label>
                      <input id={`offer-contact-${key}`} name={key} type={type} value={form.contact[key]}
                        onChange={changeContact} required className="w-full rounded-lg border border-gray-300 p-3" />
                    </div>
                  )
                )}
              </div>

              {error && <p role="alert" className="rounded-lg bg-red-50 p-4 font-semibold text-red-700">{error}</p>}
              <button type="submit" disabled={saving}
                className="rounded-lg bg-[#104c42] px-6 py-3 font-semibold text-white hover:bg-[#0c362b] disabled:cursor-not-allowed disabled:opacity-50">
                Submit Equipment Offer
              </button>
              <p className="text-xs text-gray-500">
                A partner must review, receive and inspect the item before making it available to borrowers.
              </p>
            </form>
          )}
        </div>
      </PageSection>
    </PageLayout>
  )
}
