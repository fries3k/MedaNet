import type { ChangeEvent, FormEvent } from 'react'
import type { Contact } from '../types/accounts'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import PageLayout, { PageSection, PartnerLink } from '../components/PageLayout'
import EquipmentPhoto from '../components/EquipmentPhoto'
import { availableEquipment } from '../data/availability'
import { getCatalogItems, getAvailability } from '../data/catalogView'
import { day } from '../data/dates'
import { createBorrowRequest } from '../data/lending'
import { getCurrentUser, getPartners, readData, subscribe } from '../data/store'

const contactFields: [keyof Contact, string, string][] = [
  ['name', 'Contact name', 'text'], ['email', 'Email', 'email'], ['phone', 'Phone number', 'tel'],
]

export default function EquipmentDetails() {
  const { id } = useParams()
  const [data, setData] = useState(() => readData())
  const [pickupDate, setPickupDate] = useState(day())
  const [returnDate, setReturnDate] = useState(day(7))
  const [contact, setContact] = useState<Contact>({ name: '', email: '', phone: '' })
  const [terms, setTerms] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)

  // Refresh when a partner approves, records pickup or returns equipment.
  useEffect(() => subscribe(() => setData(readData())), [])

  const item = getCatalogItems(data).find(row => String(row.id) === String(id))
  const unit = data.equipment.find(row => String(row.id) === String(id))
  const partner = getPartners(data).find(row => row.id === unit?.partnerId)
  const user = getCurrentUser(data)
  const status = getAvailability(item || { id }, data)

  // Reset the form when navigating between items or changing accounts.
  useEffect(() => {
    const current = getCurrentUser()
    setContact({ name: current?.name || '', email: current?.email || '', phone: current?.phone || '' })
    setSubmitted(false)
    setTerms(false)
    setError('')
  }, [id, user?.id])

  const validDates = !!unit && !!pickupDate && !!returnDate &&
    availableEquipment(pickupDate, returnDate, data).some(row => row.id === unit.id)

  function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!id) return
    setError('')
    try {
      // Fatima's function checks sign-in, dates, terms, conflicts, and duplicates.
      createBorrowRequest({ equipmentId: id, pickupDate, returnDate, contact, terms })
      setSubmitted(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit the request.')
    }
  }

  function updateContact(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target
    setContact(previous => ({ ...previous, [name]: value }))
  }

  if (!id || !item) return (
    <PageLayout title="Equipment not found">
      <p>Sorry, this equipment could not be found.</p>
      <Link className="text-link" to="/equipment">Back to equipment</Link>
    </PageLayout>
  )

  return (
    <PageLayout title={item.name}>
      <Link className="text-link" to="/equipment">← Back to equipment</Link>

      <div className="detail-layout">
        <PageSection id="information" title="Equipment information">
          <div className="mt-5 overflow-hidden rounded-xl border border-gray-200 bg-white">
            <EquipmentPhoto item={item} large />
            <div className="p-6">
              <p className="text-sm text-gray-500">{item.category}</p>
              <h3 className="mt-3 text-2xl font-bold">{item.name}</h3>
              <p className="mt-4 text-gray-600">{item.description}</p>
              {item.model && <p className="mt-4"><strong>Model:</strong> {item.model}</p>}
              {item.size && <p className="mt-3"><strong>Size:</strong> {item.size}</p>}
              {item.accessories && <p className="mt-3"><strong>Accessories:</strong> {item.accessories}</p>}
              <p className="mt-4"><strong>Condition:</strong> {unit?.condition || item.condition}</p>
              <p className={`mt-4 font-bold ${status.availableToday ? 'text-green-700' : 'text-red-600'}`}>
                ● {status.label}
              </p>
              {status.note && <p className="mt-2 text-sm text-gray-600">{status.note}</p>}
              <p className="mt-5 text-xs text-gray-500">
                Representative image. The actual equipment may differ.
              </p>
            </div>
          </div>
        </PageSection>

        <PageSection id="partner" title="Partner & pickup">
          <div className="mt-5 rounded-xl border border-gray-200 bg-white p-6">
            <h3 className="text-xl font-bold">{partner?.name || 'Partner information'}</h3>
            <p className="mt-3"><strong>City:</strong> {partner?.city || 'Not specified'}</p>
            <p className="mt-3"><strong>Address:</strong> {partner?.address || 'Not specified'}</p>
            <p className="mt-3"><strong>Pickup:</strong> {partner?.pickup || 'Contact the partner'}</p>
            <p className="mt-3"><strong>Opening hours:</strong> {partner?.hours || 'Not specified'}</p>
            <p className="mt-3"><strong>Delivery:</strong> {partner?.delivery ? 'By arrangement' : 'Not available'}</p>
            <p className="mt-3"><strong>Phone:</strong> {partner?.phone || 'Not specified'}</p>
            <p className="mt-3"><strong>Email:</strong> {partner?.email || 'Not specified'}</p>
            <div className="mt-5"><PartnerLink partnerId={item.partnerId} /></div>
          </div>
        </PageSection>
      </div>

      <PageSection id="borrow" title="Request to Borrow">
        <div className="mt-5 rounded-xl border border-gray-200 bg-white p-6">
          {!unit ? (
            <p className="text-red-600">This equipment is missing from the shared catalog.</p>
          ) : unit.inquiryOnly ? (
            <div>
              <h3 className="text-lg font-semibold">Partner assistance required</h3>
              <p className="mt-3 text-gray-600">
                This specialist equipment requires coordination for transport or setup.
                Please contact the partner instead of making an online reservation.
              </p>
              <p className="mt-4"><strong>Email:</strong> {partner?.email || 'Not specified'}</p>
              <p className="mt-2"><strong>Phone:</strong> {partner?.phone || 'Not specified'}</p>
            </div>
          ) : submitted ? (
            <div role="status">
              <h3 className="text-xl font-bold text-green-700">Request submitted successfully!</h3>
              <p className="mt-3 text-gray-600">
                Your request is pending partner approval. Track it in My Activity.
              </p>
              <Link to="/account/activity?tab=borrowing" className="mt-4 inline-block font-semibold text-[#104c42] underline">
                View My Activity
              </Link>
            </div>
          ) : unit.status !== 'available' ? (
            <p className="text-red-600">This equipment is currently unavailable for borrowing.</p>
          ) : !user ? (
            <div>
              <p className="text-gray-600">Please sign in before requesting equipment.</p>
              <Link to="/sign-in" state={{ from: `/equipment/${encodeURIComponent(id)}` }}
                className="mt-4 inline-block rounded-lg bg-[#104c42] px-5 py-3 font-semibold text-white">
                Sign in to borrow
              </Link>
            </div>
          ) : (
            <form onSubmit={submitRequest} className="space-y-5">
              <p className="text-gray-600">
                Choose your dates and confirm contact details. A partner must approve the request before pickup.
              </p>
              {!status.availableToday && (
                <p className="text-sm text-gray-600">
                  This item is not available today. You may choose later dates if there is no booking conflict.
                </p>
              )}
              <div>
                <label htmlFor="pickupDate" className="mb-2 block font-semibold">Pickup date</label>
                <input id="pickupDate" type="date" min={day()} value={pickupDate}
                  onChange={event => { setPickupDate(event.target.value); setError('') }} required
                  className="w-full rounded-lg border border-gray-300 p-3" />
              </div>
              <div>
                <label htmlFor="returnDate" className="mb-2 block font-semibold">Return date</label>
                <input id="returnDate" type="date" min={pickupDate || day()} value={returnDate}
                  onChange={event => { setReturnDate(event.target.value); setError('') }} required
                  className="w-full rounded-lg border border-gray-300 p-3" />
              </div>
              {!validDates && (
                <p className="text-sm text-red-600" role="status">
                  Not available for the selected dates. Try another date range.
                </p>
              )}
              {contactFields.map(
                ([key, label, type]) => (
                  <div key={key}>
                    <label htmlFor={`borrow-${key}`} className="mb-2 block font-semibold">{label}</label>
                    <input id={`borrow-${key}`} name={key} type={type} value={contact[key]}
                      onChange={updateContact} required
                      className="w-full rounded-lg border border-gray-300 p-3" />
                  </div>
                )
              )}
              <label className="flex items-start gap-3">
                <input type="checkbox" checked={terms} onChange={event => setTerms(event.target.checked)}
                  className="mt-1" />
                <span className="text-sm text-gray-700">
                  I accept the borrowing terms and understand that partner approval is required before pickup.
                </span>
              </label>
              {error && <p role="alert" className="text-sm font-semibold text-red-600">{error}</p>}
              <button type="submit" disabled={!validDates || !terms}
                className="rounded-lg bg-[#104c42] px-6 py-3 font-semibold text-white hover:bg-[#0c362b] disabled:cursor-not-allowed disabled:opacity-50">
                Submit Borrow Request
              </button>
            </form>
          )}
        </div>
      </PageSection>
    </PageLayout>
  )
}