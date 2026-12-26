import type { Loan } from '../types/lending'
import { textField } from './AccountForm'
import { Action } from './Records'
import { reportIssue } from '../data/lending'

type LoanActionProps = { loan: Loan, staff?: boolean }

export function IssueAction({ loan, staff }: LoanActionProps) {
  return <Action label="Report an issue" fields={[
    ['type', 'Issue type', ['Damage', 'Missing parts', 'Return problem']],
    ['notes', 'What happened?', 'textarea'], ['photo', 'Optional photo (up to 200 KB)', 'file', true],
  ]} save={values => reportIssue(loan.id, {
    type: textField(values, 'type'), notes: textField(values, 'notes'), photo: textField(values, 'photo'),
  }, staff)} success="Issue reported. The equipment is on hold." />
}
