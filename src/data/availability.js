import { day, validDay } from './dates.js'
import { check, readData } from './store.js'

// The catalog can filter a snapshot without reading storage for every unit.
export function availableEquipment(pickupDate, returnDate, data = readData()) {
  if (pickupDate < day()) return []
  return data.equipment.filter(unit => !availabilityProblem(data, unit, pickupDate, returnDate))
}

export function isLive(loan) {
  return loan.status === 'reserved' || loan.status === 'active'
}

export function hasCommitment(data, unit) {
  return data.loans.some(loan => loan.equipmentId === unit.id && isLive(loan))
}

export function hasIssue(data, unit) {
  return data.issues.some(issue => issue.equipmentId === unit.id && issue.status !== 'resolved')
}

export function loanStatus(loan) {
  if (loan.archived) return 'archived'
  if (loan.status === 'active' && loan.returnDate < day()) return 'overdue'
  return loan.status
}

export function checkDates(data, unit, start, end, exceptLoan) {
  const problem = availabilityProblem(data, unit, start, end, exceptLoan)
  check(!problem, problem)
}

function availabilityProblem(data, unit, start, end, exceptLoan) {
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
