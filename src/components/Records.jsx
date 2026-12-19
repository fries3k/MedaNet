import { createContext, useContext, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAccounts } from './Accounts'
import AccountForm from './AccountForm'
import { displayDay } from '../data/dates'

const Notice = createContext(null)

export function Workspace({ title, subtitle, tabs, children }) {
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

// Show a form only when the action needs more details.
export function Action({ label, save, fields, initial, success, primary = false }) {
  const notify = useContext(Notice)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')

  function done() {
    setOpen(false)
    notify(success || 'Changes saved.')
  }

  function handleClick() {
    notify('')
    setError('')
    if (fields) {
      setOpen(!open)
      return
    }
    try {
      save()
      done()
    } catch (error) {
      setError(error.message)
    }
  }

  return (
    <div className={open ? 'record-action expanded' : 'record-action'}>
      <button className={primary ? 'btn' : 'secondary-button'} type="button"
        aria-expanded={fields ? open : undefined} onClick={handleClick}>{open ? 'Cancel' : label}</button>
      {open && <AccountForm fields={fields} initial={initial} submit={label} onSave={save} onDone={done} />}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}

export function Record({ title, status, reference, children }) {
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

export function ContactLine({ contact }) {
  return <p>{contact.name} · <a href={'tel:' + contact.phone}>{contact.phone}</a> · <a href={'mailto:' + contact.email}>{contact.email}</a></p>
}

export function PartnerDetails({ id, pickup }) {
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

export function ItemDetails({ item }) {
  return (
    <details>
      <summary>Item details</summary>
      <p>{[item.category, item.model, item.size, item.condition].filter(Boolean).join(' · ')}</p>
      <p>Accessories: {item.accessories || 'None listed'}</p>
      {item.faults && <p>Known faults: {item.faults}</p>}
      {item.missingParts && <p>Missing parts: {item.missingParts}</p>}
      {item.photo && <img className="record-photo" src={item.photo} alt={item.name} />}
    </details>
  )
}

export function OfferDetails({ offer }) {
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
      {offer.recallDate && <p>Return requested {displayDay(offer.recallDate)}. New reservations are paused.</p>}
      {offer.collectionDate && <p>Collected {displayDay(offer.collectionDate)} · {offer.collectionNotes}</p>}
      <ItemDetails item={offer} />
    </>
  )
}

export function IssueDetails({ issue }) {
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

export function LoanDetails({ loan }) {
  const { data } = useAccounts()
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
