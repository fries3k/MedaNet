import type { Loan } from '../types/lending'
import { textField } from './AccountForm'
import { Action } from './Records'
import { useAccounts } from './Accounts'
import { rateLoan, reportIssue } from '../data/lending'

type LoanActionProps = { loan: Loan, staff?: boolean }

export function IssueAction({ loan, staff }: LoanActionProps) {
  return <Action label="Report an issue" fields={[
    ['type', 'Issue type', ['Damage', 'Missing parts', 'Return problem']],
    ['notes', 'What happened?', 'textarea'], ['photo', 'Optional photo (up to 200 KB)', 'file', true],
  ]} save={values => reportIssue(loan.id, {
    type: textField(values, 'type'), notes: textField(values, 'notes'), photo: textField(values, 'photo'),
  }, staff)} success="Issue reported. The equipment is on hold." />
}

export function RatingAction({ loan, staff = false }: LoanActionProps) {
  const { data } = useAccounts()
  const existing = data.feedback.find(f => f.loanId === loan.id && f.by === (staff ? 'partner' : 'member'))
  if (existing) return <p>Your rating: {existing.rating}/5 · {existing.notes}</p>
  return <Action label={staff ? 'Rate borrower' : 'Leave feedback'} fields={[
    ['rating', 'Rating out of 5', ['5', '4', '3', '2', '1']],
    ['notes', staff ? 'Private comments (optional)' : 'Communication and pickup (optional)', 'textarea', true],
  ]} save={values => rateLoan(loan.id, {
    rating: textField(values, 'rating'), notes: textField(values, 'notes'),
  }, staff)} success="Thank you. Your rating was saved." />
}
