import type { ReactNode } from 'react'
import type { Contact } from '../types/accounts'
import type { Equipment } from '../types/equipment'
import type { SharedIssue, Loan, Offer } from '../types/lending'
import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { photoBucket } from '../data/catalogPhotos'
import { Link, useSearchParams } from 'react-router'
import { useLending } from './Lending'
import { useAccounts } from './Accounts'
import AccountForm, { type FormProps } from './AccountForm'
import { displayDay } from '../data/dates'

const Notice = createContext<((message: string) => void) | null>(null)

type Tab = { key: string, label: string, rows: { id: string }[] }
type WorkspaceProps<T extends Tab> = {
  title: string
  subtitle: string
  tabs: T[]
  children: (tab: T) => ReactNode
}

export function Workspace<T extends Tab>({ title, subtitle, tabs, children }: WorkspaceProps<T>) {
  const [params] = useSearchParams()
  const selected = tabs.find(tab => tab.key === params.get('tab')) || tabs[0]
  const [message, setMessage] = useState('')
  return (
    <article className="wrap accounts workspace">
      <p className="workspace-subtitle">{subtitle}</p>
      <h1>{title}</h1>
      <nav aria-label={title + ' sections'} className="account-tabs">
        {tabs.map(tab => (
          <Link key={tab.key} to={`?tab=${tab.key}`} onClick={() => setMessage('')}
            aria-current={selected === tab ? 'page' : undefined}>
            {tab.label} <span>{tab.rows.length}</span>
          </Link>
        ))}
      </nav>
      <Notice.Provider value={setMessage}>
        {message && <p className="saved-notice" role="status">{message}</p>}
        <div key={selected.key}>{children(selected)}</div>
      </Notice.Provider>
    </article>
  )
}

type ActionProps = { label: string, success?: string, primary?: boolean } & (
  | { fields?: undefined, initial?: undefined, save: () => void | Promise<void> }
  | { fields: FormProps['fields'], initial?: FormProps['initial'], save: FormProps['onSave'] }
)

// Show a form only when the action needs more details.
export function Action({ label, save, fields, initial, success, primary = false }: ActionProps) {
  const notify = useContext(Notice)
  const { refresh } = useLending()
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')

  function done() {
    setOpen(false)
    notify?.(success || 'Changes saved.')
  }

  async function handleClick() {
    if (busy) return
    notify?.('')
    setError('')
    if (fields) {
      setOpen(!open)
      return
    }
    try {
      setBusy(true)
      await save()
      await refresh()
      done()
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={open ? 'record-action expanded' : 'record-action'}>
      <button className={primary ? 'btn' : 'secondary-button'} type="button"
        disabled={busy} aria-expanded={fields ? open : undefined} onClick={handleClick}>{open ? 'Cancel' : label}</button>
      {open && fields && <AccountForm fields={fields} initial={initial} submit={label} onSave={async values => {
        setBusy(true)
        try {
          await save(values)
          await refresh()
        } finally {
          setBusy(false)
        }
      }} onDone={done} />}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}

type RecordProps = { title: string, status: string, reference: string, children: ReactNode }

export function Record({ title, status, reference, children }: RecordProps) {
  return (
    <article className="record">
      <div className="record-heading">
        <div><p className="record-reference">{reference}</p><h3>{title}</h3></div>
        <span className="status-label">{status}</span>
      </div>
      {children}
    </article>
  )
}

export function ContactLine({ contact }: { contact: Contact }) {
  return <p>{contact.name} · <a href={'tel:' + contact.phone}>{contact.phone}</a> · <a href={'mailto:' + contact.email}>{contact.email}</a></p>
}

export function PartnerDetails({ id, pickup }: { id: string, pickup: boolean }) {
  const { partners } = useAccounts()
  const partner = partners.find(p => p.id === id)
  if (!partner) return <p>Organization unavailable</p>
  return (
    <div className="partner-line">
      <Link to={`/partners/${id}`}>{partner.name}</Link> · <a href={'tel:' + partner.phone}>{partner.phone}</a> · <a href={'mailto:' + partner.email}>{partner.email}</a>
      {pickup && <p>{partner.address} · {partner.pickup} · {partner.hours}</p>}
    </div>
  )
}

// Download with the current session only when the user opens the details.
// Blob URLs are local to this browser and released when the panel closes.
function OfferPhoto({ path, name }: { path: string, name: string }) {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    let objectUrl = ''
    async function download() {
      try {
        const { data, error } = await supabase.storage.from(photoBucket).download(path)
        if (!active) return
        if (error || !data) throw new Error()
        objectUrl = URL.createObjectURL(data)
        setUrl(objectUrl)
      } catch {
        if (active) setFailed(true)
      }
    }
    void download()
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [path])
  if (failed) return <p role="alert">Could not load photo. Reopen item details to retry.</p>
  return url ? <img className="record-photo" src={url} alt={name} /> : <p>Loading photo…</p>
}

export function ItemDetails({ item, offerPhoto }: { item: Equipment | Offer, offerPhoto?: string }) {
  const [open, setOpen] = useState(false)
  const path = 'faults' in item ? item.photo : offerPhoto
  return (
    <details onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>Item details</summary>
      <p>{[item.category, item.model, item.size, item.condition].filter(Boolean).join(' · ')}</p>
      <p>Accessories: {item.accessories || 'None listed'}</p>
      {'faults' in item && item.faults && <p>Known faults: {item.faults}</p>}
      {'missingParts' in item && item.missingParts && <p>Missing parts: {item.missingParts}</p>}
      {open && path && <OfferPhoto key={path} path={path} name={item.name} />}
      {'source' in item && item.source === 'stock' && item.photo &&
        <img className="record-photo" src={item.photo} alt={item.name} />}
    </details>
  )
}

export function OfferDetails({ offer }: { offer: Offer }) {
  return (
    <>
      <p>{offer.type === 'temporary' ? 'Temporary loan' : 'Donation'} · Offered {displayDay(offer.created)}</p>
      {offer.type === 'temporary' && <>
        <p>Available from {displayDay(offer.availableFrom)} · Owner deadline {displayDay(offer.ownerDeadline)}</p>
        <p>Collection plan: {offer.collectionPlan}</p>
        {offer.latestReturn && <p>Last borrower return: {displayDay(offer.latestReturn)}</p>}
      </>}
      {offer.reason && <p>Decision: {offer.reason}</p>}
      {offer.instructions && <p>Handover: {offer.instructions}</p>}
      {offer.handoverDate && <p>{offer.type === 'donation' ? 'Ownership transferred' : 'Received'} on {displayDay(offer.handoverDate)}</p>}
      {offer.type === 'temporary' && offer.recallDate && <p>Return requested {displayDay(offer.recallDate)}. New reservations are paused.</p>}
      {offer.type === 'temporary' && offer.collectionDate && <p>Collected {displayDay(offer.collectionDate)} · {offer.collectionNotes}</p>}
      <ItemDetails item={offer} />
    </>
  )
}

export function IssueDetails({ issue }: { issue: SharedIssue }) {
  return (
    <div className="record-note">
      <strong>{issue.type} · {issue.status}</strong> · {displayDay(issue.created)}
      <p>{issue.notes}</p>
      {issue.photo && <img className="record-photo" src={issue.photo} alt="Issue attachment" />}
      {issue.reviewNotes && <p>Update: {issue.reviewNotes}</p>}
      {issue.outcome && <p>Resolution: {issue.outcome}</p>}
    </div>
  )
}

export function LoanDetails({ loan }: { loan: Loan }) {
  const { data } = useLending()
  return (
    <>
      <p>Pickup {displayDay(loan.pickupDate)} · Due {displayDay(loan.returnDate)}</p>
      {loan.pickup && <p>Collected {displayDay(loan.pickup.date)} · {loan.pickup.condition} · {loan.pickup.accessories}</p>}
      {loan.returned && <p>Returned {displayDay(loan.returned.date)} · {loan.returned.condition} · {loan.returned.accessories} · Differences: {loan.returned.differences}</p>}
      {loan.extensions.map((extension, index) => (
        <p className="record-note" key={index}>Extension to {displayDay(extension.date)} · {extension.status} · {extension.reason}
          {extension.decision && ' · ' + extension.decision}</p>
      ))}
      {data.issues.filter(i => i.loanId === loan.id).map(issue => <IssueDetails key={issue.id} issue={issue} />)}
    </>
  )
}
