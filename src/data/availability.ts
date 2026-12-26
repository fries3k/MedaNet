import type { Equipment } from '../types/equipment'
import type { Loan, LendingRecords } from '../types/lending'

// Presentation only. All lending decisions run under the database unit lock.
export function isLive(loan: Loan) {
  return loan.status === 'reserved' || loan.status === 'active'
}

export function hasCommitment(data: LendingRecords, unit: Equipment) {
  return data.loans.some(loan => loan.equipmentId === unit.id && isLive(loan))
}

export function hasIssue(data: LendingRecords, unit: Equipment) {
  return data.issues.some(issue => issue.equipmentId === unit.id && issue.status !== 'resolved')
}

export function loanStatus(loan: Loan, today: string) {
  if (loan.archived) return 'archived'
  if (loan.status === 'active' && loan.returnDate < today) return 'overdue'
  return loan.status
}
