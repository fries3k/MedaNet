import type { Equipment } from '../types/equipment'
import type { Loan } from '../types/lending'
import type { AppData } from '../types/storage'
import { day, validDay } from './dates'
import { readData } from './store'

// The catalog can filter a snapshot without reading storage for every unit.
export function availableEquipment(pickupDate: string, returnDate: string, data = readData()) {
  if (pickupDate < day()) return []
  return data.equipment.filter(unit => !availabilityProblem(data, unit, pickupDate, returnDate))
}

export function isLive(loan: Loan) {
  return loan.status === 'reserved' || loan.status === 'active'
}

export function hasCommitment(data: AppData, unit: Equipment) {
  return data.loans.some(loan => loan.equipmentId === unit.id && isLive(loan))
}

export function hasIssue(data: AppData, unit: Equipment) {
  return data.issues.some(issue => issue.equipmentId === unit.id && issue.status !== 'resolved')
}

export function loanStatus(loan: Loan) {
  if (loan.archived) return 'archived'
  if (loan.status === 'active' && loan.returnDate < day()) return 'overdue'
  return loan.status
}

export function checkDates(data: AppData, unit: Equipment, start: string, end: string, exceptLoan?: string) {
  const problem = availabilityProblem(data, unit, start, end, exceptLoan)
  if (problem) throw new Error(problem)
}

function availabilityProblem(data: AppData, unit: Equipment, start: string, end: string, exceptLoan?: string) {
  if (!validDay(start) || !validDay(end) || start > end) return 'Choose valid pickup and return dates in order.'
  if (unit.inquiryOnly) return 'Contact this partner about specialist equipment.'
  if (unit.recalled || unit.status !== 'available' || hasIssue(data, unit)) return 'This item is unavailable or on hold.'
  if (unit.availableFrom && start < unit.availableFrom) return 'Pickup is before the available date.'
  if (unit.latestReturn && end > unit.latestReturn) return 'The return date exceeds the owner’s lending window.'
  // Both endpoints are occupied. An overdue loan has no known collection date.
  const conflict = data.loans.some(loan => loan.equipmentId === unit.id && isLive(loan) &&
    loan.id !== exceptLoan && (loanStatus(loan) === 'overdue' || (start <= loan.returnDate && end >= loan.pickupDate)))
  if (conflict) return 'These dates conflict with an existing loan. Choose other dates or another item.'
}
