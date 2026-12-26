import type { ChangeEvent, FormEvent } from 'react'
import type { Contact } from '../types/accounts'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import PageLayout, { PageSection, PartnerLink } from '../components/PageLayout'
import EquipmentPhoto from '../components/EquipmentPhoto'
import PublicStatus from '../components/PublicStatus'
import { getCurrentUser, readData } from '../data/store'
import { checkAvailability, useAvailability, useCatalog } from '../data/catalogView'
import { day } from '../data/dates'
import { createBorrowRequest } from '../data/lending'
import { useAccounts } from '../components/Accounts'

const contactFields: [keyof Contact, string, string][] = [
  ['name', 'Contact name', 'text'], ['email', 'Email', 'email'], ['phone', 'Phone number', 'tel'],
]

export default function EquipmentDetails() {
  const { id } = useParams()
  const { user, partners, directoryLoading, directoryError } = useAccounts()
  const result = useCatalog(id)
  const item = result.data?.[0]
  const partner = partners.find(row => row.id === item?.partnerId)
  const [pickup, setPickupDate] = useState<string>()
  const [due, setReturnDate] = useState<string>()
  const pickupDate = pickup ?? item?.checkedOn ?? ''
  const returnDate = due ?? (item ? day(7, item.checkedOn) : '')
  const [contact, setContact] = useState<Contact>({ name: '', email: '', phone: '' })
  const [terms, setTerms] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const [saving, setSaving] = useState(false)
  const submission = useRef<AbortController | null>(null)
  const dates = useAvailability(user && item?.acceptsRequests && !submitted ? id : undefined, pickupDate, returnDate)

  useEffect(() => {
    setSaving(false)
    return () => {
      submission.current?.abort()
      submission.current = null
    }
  }, [id, user?.id])

  // Reset the form when navigating between items or changing accounts.
  useEffect(() => {
    setContact({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '' })
    setSubmitted(false)
    setTerms(false)
    setError('')
  }, [id, user?.id, user?.name, user?.email, user?.phone])

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!id || !item || !user || !dates.data || !terms || submission.current) return
    const controller = new AbortController()
    submission.current = controller
    setSaving(true)
    setError('')
    try {
      // Phase 4 only reads Supabase. Recheck the exact dates immediately before
      // the local workflow checks its own commitments and writes a pending request.
      const free = await checkAvailability(id, pickupDate, returnDate, controller.signal)
      if (controller.signal.aborted || getCurrentUser()?.id !== user.id) return
      if (!free) {
        dates.retry()
        throw new Error('Not available for the selected dates. Try another date range.')
      }
      if (!readData().equipment.some(unit => unit.id === id && unit.partnerId === item.partnerId)) {
        throw new Error('This equipment is not available in this browser’s lending records yet.')
      }
      createBorrowRequest({ equipmentId: id, pickupDate, returnDate, contact, terms })
      setSubmitted(true)
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Could not submit the request.')
    } finally {
      if (submission.current === controller) {
        submission.current = null
        setSaving(false)
      }
    }
  }

  function updateContact(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target
    setContact(previous => ({ ...previous, [name]: value }))
  }

  if (directoryLoading || directoryError || result.loading || result.error) {
    return <PageLayout title="Equipment information">
      <PublicStatus loading="Loading equipment…" error={directoryError || result.error}
        retry={directoryError ? undefined : result.retry} />
    </PageLayout>
  }

  if (!id || !item) return (
    <PageLayout title="Equipment not found">
      <p>Sorry, this equipment could not be found.</p>
      <Link className="text-link" to="/equipment">Back to equipment</Link>
    </PageLayout>
  )

  const status = item.availability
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
              <p className="mt-4"><strong>Condition:</strong> {item.condition}</p>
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
          {item.inquiryOnly ? (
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
          ) : !item.acceptsRequests ? (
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
                <input id="pickupDate" type="date" disabled={saving} min={item.checkedOn} value={pickupDate}
                  onChange={event => { setPickupDate(event.target.value); setError('') }} required
                  className="w-full rounded-lg border border-gray-300 p-3" />
              </div>
              <div>
                <label htmlFor="returnDate" className="mb-2 block font-semibold">Return date</label>
                <input id="returnDate" type="date" disabled={saving} min={pickupDate || item.checkedOn} value={returnDate}
                  onChange={event => { setReturnDate(event.target.value); setError('') }} required
                  className="w-full rounded-lg border border-gray-300 p-3" />
              </div>
              {dates.error || dates.loading ? (
                <PublicStatus loading="Checking availability…" error={dates.error} retry={dates.retry} />
              ) : !dates.data && (
                <p className="text-sm text-red-600" role="status">
                  Not available for the selected dates. Try another date range.
                </p>
              )}
              {contactFields.map(
                ([key, label, type]) => (
                  <div key={key}>
                    <label htmlFor={`borrow-${key}`} className="mb-2 block font-semibold">{label}</label>
                    <input id={`borrow-${key}`} name={key} type={type} value={contact[key]} disabled={saving}
                      onChange={updateContact} required
                      className="w-full rounded-lg border border-gray-300 p-3" />
                  </div>
                )
              )}
              <label className="flex items-start gap-3">
                <input type="checkbox" disabled={saving} checked={terms} onChange={event => setTerms(event.target.checked)}
                  className="mt-1" />
                <span className="text-sm text-gray-700">
                  I accept the borrowing terms and understand that partner approval is required before pickup.
                </span>
              </label>
              {error && <p role="alert" className="text-sm font-semibold text-red-600">{error}</p>}
              <button type="submit" disabled={saving || !dates.data || !terms}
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
