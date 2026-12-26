import type { ActivityRequest, Offer } from '../types/lending'
import { textField } from '../components/AccountForm'
import { useState } from 'react'
import { Link } from 'react-router'
import { useLending } from '../components/Lending'
import { useAccounts } from '../components/Accounts'
import { Workspace, Record, PartnerDetails, Action, LoanDetails, OfferDetails } from '../components/Records'
import { IssueAction } from '../components/LoanActions'
import { updateOffer } from '../data/offers'
import { decideRequest, updateCollection, updateLoan } from '../data/lending'
import { loanStatus } from '../data/availability'
import { displayDay } from '../data/dates'
import { catalog, offer } from '../navigation'

type ActivityTab = {
  key: 'borrowing' | 'contributions'
  label: string
  rows: (ActivityRequest | Offer)[]
}

function Borrowing({ request }: { request: ActivityRequest }) {
  const { data } = useLending()
  const loan = data.loans.find(item => item.requestId === request.id)
  const status = loan ? loanStatus({ ...loan, archived: false }, data.today) : request.status
  return (
    <Record title={request.unitName} reference={request.equipmentId} status={status}>
      <PartnerDetails id={request.partnerId} pickup={status === 'reserved'} />
      {loan ? <LoanDetails loan={loan} /> :
        <p>Requested for {displayDay(request.pickupDate)} – {displayDay(request.returnDate)}</p>}
      {request.reason && <p>{request.reason} <Link to={catalog}>Find another item</Link></p>}
      <div className="record-actions">
        {status === 'pending' && <Action label="Cancel request" save={() => decideRequest(request.id, 'cancel')}
          success="Request canceled. You can find it in history." />}
        {loan?.status === 'active' && <>
          {!request.recalled && !loan.extensions.some(e => e.status === 'pending') &&
            <Action label="Request extension" fields={[['date', 'Proposed return date', 'date'], ['reason', 'Reason', 'textarea']]}
              save={values => updateLoan(loan.id, 'extend', { date: textField(values, 'date'), reason: textField(values, 'reason') })} success="Extension requested. Your due date stays the same until approved." />}
          <IssueAction loan={loan} />
        </>}
      </div>
    </Record>
  )
}

function Contribution({ item }: { item: Offer }) {
  const { data } = useLending()
  const linked = data.linkedOffers.some(offer => offer.id === item.id)
  const donation = item.type === 'donation'
  return (
    <Record title={item.name} reference={item.equipmentId || 'Contribution'}
      status={donation && item.status === 'received' ? 'donated' : item.status}>
      <PartnerDetails id={item.partnerId} pickup={item.status === 'accepted'} />
      <OfferDetails offer={item} />
      <div className="record-actions">
        {['pending', 'accepted'].includes(item.status) &&
          <Action label="Withdraw offer" save={() => updateOffer(item.id, 'withdraw')} success="Offer withdrawn. See history for details." />}
        {!donation && item.status === 'received' &&
          <Action label="Request my item back" save={() => linked ? updateCollection(item.id, 'recall') : updateOffer(item.id, 'recall')}
            success="Return requested. Contact the partner to arrange collection around existing loans." />}
      </div>
    </Record>
  )
}

function ActivityList({ tab }: { tab: ActivityTab }) {
  const [history, setHistory] = useState(false)
  const borrowing = tab.key === 'borrowing'
  const { data } = useLending()

  function completed(row: ActivityRequest | Offer) {
    if ('pickupDate' in row) {
      return ['declined', 'canceled'].includes(row.status) ||
        data.loans.some(loan => loan.requestId === row.id && loan.status === 'returned')
    }
    return ['declined', 'referred', 'withdrawn', 'collected'].includes(row.status) ||
      (row.type === 'donation' && row.status === 'received')
  }

  const rows = tab.rows.filter(row => completed(row) === history)

  return (
    <>
      <div className="view-options">
        <button aria-pressed={!history} onClick={() => setHistory(false)}>Active</button>
        <button aria-pressed={history} onClick={() => setHistory(true)}>History</button>
      </div>
      {!rows.length && <div className="account-empty">
        <h2>{history ? 'No past activity yet' : borrowing ? 'No current requests or loans' : 'No active contributions'}</h2>
        <Link className="text-link" to={borrowing ? catalog : offer}>{borrowing ? 'Browse equipment' : 'Offer equipment'}</Link>
      </div>}
      {rows.map(row => 'pickupDate' in row ? <Borrowing key={row.id} request={row} /> : <Contribution key={row.id} item={row} />)}
    </>
  )
}

export default function MyActivity() {
  const { data } = useLending()
  const { user } = useAccounts()
  if (!user) return null
  const mine = (item: { userId: string }) => item.userId === user.id
  const tabs: ActivityTab[] = [
    { key: 'borrowing', label: 'Borrowing', rows: data.requests.filter(mine) },
    { key: 'contributions', label: 'My contributions', rows: data.offers.filter(mine) },
  ]
  return (
    <Workspace title="My activity" subtitle={user.name} tabs={tabs}>
      {selected => <ActivityList tab={selected} />}
    </Workspace>
  )
}
