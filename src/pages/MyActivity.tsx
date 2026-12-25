import type { BorrowingRequest, Offer } from '../types/lending'
import { textField } from '../components/AccountForm'
import { useState } from 'react'
import { Link } from 'react-router'
import { useAccounts } from '../components/Accounts'
import { Workspace, Record, PartnerDetails, Action, LoanDetails, OfferDetails } from '../components/Records'
import { RatingAction, IssueAction } from '../components/LoanActions'
import { decideRequest, updateLoan, updateOffer } from '../data/lending'
import { loanStatus } from '../data/availability'
import { displayDay } from '../data/dates'
import { catalog, offer } from '../navigation'

type ActivityTab = {
  key: 'borrowing' | 'contributions'
  label: string
  rows: (BorrowingRequest | Offer)[]
}

function Borrowing({ request }: { request: BorrowingRequest }) {
  const { data } = useAccounts()
  const unit = data.equipment.find(item => item.id === request.equipmentId)
  if (!unit) return null
  const loan = data.loans.find(item => item.requestId === request.id)
  const status = loan ? loanStatus({ ...loan, archived: false }) : request.status
  return (
    <Record title={unit.name} reference={unit.id} status={status}>
      <PartnerDetails id={request.partnerId} pickup={status === 'reserved'} />
      {loan ? <LoanDetails loan={loan} /> :
        <p>Requested for {displayDay(request.pickupDate)} – {displayDay(request.returnDate)}</p>}
      {request.reason && <p>{request.reason} <Link to={catalog}>Find another item</Link></p>}
      <div className="record-actions">
        {status === 'pending' && <Action label="Cancel request" save={() => decideRequest(request.id, 'cancel')}
          success="Request canceled. You can find it in history." />}
        {loan?.status === 'active' && <>
          {!unit.recalled && !loan.extensions.some(e => e.status === 'pending') &&
            <Action label="Request extension" fields={[['date', 'Proposed return date', 'date'], ['reason', 'Reason', 'textarea']]}
              save={values => updateLoan(loan.id, 'extend', { date: textField(values, 'date'), reason: textField(values, 'reason') })} success="Extension requested. Your due date stays the same until approved." />}
          <IssueAction loan={loan} />
        </>}
        {loan && status === 'returned' && <RatingAction loan={loan} />}
      </div>
    </Record>
  )
}

function Contribution({ item }: { item: Offer }) {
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
          <Action label="Request my item back" save={() => updateOffer(item.id, 'recall')}
            success="Return requested. Contact the partner to arrange collection around existing loans." />}
      </div>
    </Record>
  )
}

function ActivityList({ tab }: { tab: ActivityTab }) {
  const [history, setHistory] = useState(false)
  const borrowing = tab.key === 'borrowing'
  const { data } = useAccounts()

  function completed(row: BorrowingRequest | Offer) {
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
  const { data, user } = useAccounts()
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
