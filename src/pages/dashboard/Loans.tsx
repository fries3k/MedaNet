import type { BorrowingRequest, Issue, Loan } from '../../types/lending'
import type { Equipment } from '../../types/equipment'
import { textField, type FormField, type FormValues } from '../../components/AccountForm'
import { Action, ContactLine, IssueDetails, LoanDetails, Record } from '../../components/Records'
import { IssueAction, RatingAction } from '../../components/LoanActions'
import { useAccounts } from '../../components/Accounts'
import { decideRequest, reviewIssue, updateLoan } from '../../data/lending'
import { day, displayDay } from '../../data/dates'

export function Requests({ row, unit }: { row: BorrowingRequest, unit: Equipment }) {
  return (
    <Record title={unit.name} status={row.status} reference={unit.id}>
      <ContactLine contact={row.contact} />
      <p>{displayDay(row.pickupDate)} – {displayDay(row.returnDate)} · {row.terms ? 'Terms accepted' : 'Terms outstanding'}</p>
      {row.reason && <p>{row.reason}</p>}
      {row.status === 'pending' && <div className="record-actions">
        <Action primary label="Approve and reserve" save={() => decideRequest(row.id, 'approve')} success="Reserved. Open Loans to manage pickup." />
        <Action label="Decline" fields={[['reason', 'Reason and alternatives', 'textarea']]}
          save={values => decideRequest(row.id, 'decline', { reason: textField(values, 'reason') })} />
      </div>}
    </Record>
  )
}

const snapshotFields: FormField[] = [['condition', 'Condition'], ['accessories', 'Accessories (or None)']]
const decision: FormField[] = [['decision', 'Decision reason']]

export function Loans({ row: loan, status, unit }: { row: Loan, status: string, unit: Equipment }) {
  const { data } = useAccounts()
  const request = data.requests.find(item => item.id === loan.requestId)
  if (!request) return null
  const change = (action: 'pickup' | 'return' | 'approve extension' | 'decline extension') => (values: FormValues) =>
    updateLoan(loan.id, action, {
      condition: textField(values, 'condition'), accessories: textField(values, 'accessories'),
      decision: textField(values, 'decision'), differences: textField(values, 'differences'),
    })
  const pending = loan.extensions.some(item => item.status === 'pending')
  const feedback = data.feedback.find(item => item.loanId === loan.id && item.by === 'member')
  return (
    <Record title={unit.name} status={status} reference={unit.id}>
      <ContactLine contact={request.contact} />
      <LoanDetails loan={loan} />
      {feedback && <p>Pickup feedback: {feedback.rating}/5 · {feedback.notes}</p>}
      {unit.recalled && loan.status !== 'returned' && <p>Owner requested collection. Agree a return or alternative with the borrower.</p>}
      <div className="record-actions">
        {loan.status === 'reserved' && day() >= loan.pickupDate && day() <= loan.returnDate &&
          <Action primary label="Record pickup" fields={snapshotFields} initial={unit} save={change('pickup')} />}
        {pending && <>
          <Action primary label="Approve extension" fields={decision} save={change('approve extension')} />
          <Action label="Decline extension" fields={decision} save={change('decline extension')} />
        </>}
        {loan.status === 'active' &&
          <Action primary label="Record return" initial={loan.pickup} save={change('return')}
            fields={[...snapshotFields, ['differences', 'Differences from pickup (or None)', 'textarea']]}
            success="Return recorded. Check the unit in Inventory before lending again." />}
        {!loan.archived && unit.status !== 'archived' && <IssueAction loan={loan} staff />}
        {loan.status === 'returned' && <RatingAction loan={loan} staff />}
        {loan.status === 'returned' && !loan.archived && <Action label="Archive loan" save={() => updateLoan(loan.id, 'archive')} />}
      </div>
    </Record>
  )
}

export function Issues({ row, unit }: { row: Issue, unit: Equipment }) {
  const { data } = useAccounts()
  const reporter = data.users.find(user => user.id === row.userId)
  return (
    <Record title={unit.name} reference={unit.id} status={row.status}>
      <p>Reported by {reporter?.name} · Loan {row.loanId}</p>
      <IssueDetails issue={row} />
      {row.status !== 'resolved' && <div className="record-actions">
        <Action label="Review issue" fields={[['notes', 'Review update', 'textarea']]}
          save={values => reviewIssue(row.id, { notes: textField(values, 'notes') })} />
        <Action primary label="Resolve issue" fields={[['notes', 'Resolution', 'textarea']]}
          save={values => reviewIssue(row.id, { notes: textField(values, 'notes'), status: 'resolved' })}
          success="Resolution saved. Inspect and clean the unit before publishing it." />
      </div>}
    </Record>
  )
}
