import type { Equipment } from '../types/equipment'
import type { Loan, LendingRecords } from '../types/lending'

// Presentation only. All lending decisions run under the database unit lock.
// Use the database's Sarajevo day. Pickup remains valid through returnDate.
export function isLive(loan: Loan, today: string) {
  return loan.status === 'active' || (loan.status === 'reserved' && loan.returnDate >= today)
}

export function hasCommitment(data: LendingRecords, unit: Equipment) {
  return data.loans.some(loan => loan.equipmentId === unit.id && isLive(loan, data.today))
}

export function canPrepareUnit(data: LendingRecords, unit: Equipment) {
  if (unit.status === 'archived' || unit.status === 'available' || hasIssue(data, unit)) return false
  const loans = data.loans.filter(loan => loan.equipmentId === unit.id)
  if (loans.some(loan => loan.status === 'active')) return false
  return !unit.recalled || loans.some(loan => loan.status === 'reserved' &&
    loan.pickupDate >= unit.availableFrom && loan.returnDate >= data.today && loan.returnDate <= unit.latestReturn)
}

export function hasIssue(data: LendingRecords, unit: Equipment) {
  return data.issues.some(issue => issue.equipmentId === unit.id && issue.status !== 'resolved')
}

export function loanStatus(loan: Loan, today: string) {
  if (loan.archived) return 'archived'
  if (loan.status === 'reserved' && loan.returnDate < today) return 'missed pickup'
  if (loan.status === 'active' && loan.returnDate < today) return 'overdue'
  return loan.status
}
