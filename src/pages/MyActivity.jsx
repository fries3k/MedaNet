import { useState } from 'react'
import { Link } from 'react-router'
import { useAccounts } from '../components/Accounts'
import { Workspace, Record, PartnerDetails, Action, LoanDetails, OfferDetails } from '../components/Records'
import { RatingAction, IssueAction } from '../components/LoanActions'
import { decideRequest, updateLoan, updateOffer } from '../data/lending'
import { loanStatus } from '../data/availability'
import { displayDay } from '../data/dates'
import { catalog, offer } from '../navigation'

function Borrowing({ request }) {
  const { data } = useAccounts()
  const unit = data.equipment.find(item => item.id === request.equipmentId)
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
              save={values => updateLoan(loan.id, 'extend', values)} success="Extension requested. Your due date stays the same until approved." />}
          <IssueAction loan={loan} />
        </>}
        {status === 'returned' && <RatingAction loan={loan} />}
      </div>
    </Record>
  )
}

function Contribution({ item }) {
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

function ActivityList({ tab }) {
  const [history, setHistory] = useState(false)
  const borrowing = tab.key === 'borrowing'
  const rows = tab.rows.filter(row => tab.completed(row) === history)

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
      {rows.map(row => borrowing ? <Borrowing key={row.id} request={row} /> : <Contribution key={row.id} item={row} />)}
    </>
  )
}

export default function MyActivity() {
  const { data, user } = useAccounts()
  const mine = item => item.userId === user.id
  const tabs = [
    {
      key: 'borrowing', label: 'Borrowing', rows: data.requests.filter(mine),
      completed: request => ['declined', 'canceled'].includes(request.status) ||
        data.loans.some(loan => loan.requestId === request.id && loan.status === 'returned'),
    },
    {
      key: 'contributions', label: 'My contributions', rows: data.offers.filter(mine),
      completed: item => ['declined', 'referred', 'withdrawn', 'collected'].includes(item.status) ||
        (item.type === 'donation' && item.status === 'received'),
    },
  ]
  return (
    <Workspace title="My activity" subtitle={user.name} tabs={tabs}>
      {selected => <ActivityList tab={selected} />}
    </Workspace>
  )
}
