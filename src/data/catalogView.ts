import type { Availability, CatalogItem } from '../types/equipment'
import type { AppData } from '../types/storage'
import { equipmentItems } from './equipment'
import { availableEquipment } from './availability'
import { day, displayDay } from './dates'

// Public catalog: 26 curated demo entries plus units added by partners.
// Keep Fatima's original classroom fixtures in the shared store for requests/history.
// New units are visible after inspection/publishing, not while under inspection.
export function getCatalogItems(data: AppData): CatalogItem[] {
  const byId = new Map(data.equipment.map(unit => [String(unit.id), unit]))
  const demoIds = new Set(equipmentItems.map(item => String(item.id)))

  const demo = equipmentItems.map(item => {
    const live = byId.get(String(item.id))
    return live ? { ...item, ...live, description: item.description } : item
  })

  const added = data.equipment
    .filter(unit => String(unit.id).startsWith('U-') && !demoIds.has(String(unit.id)))
    .filter(unit => !['inspection', 'archived'].includes(unit.status))
    .map(unit => ({
      ...unit,
      description: unit.availabilityNotes || 'Equipment offered through a MedaNet partner.'
    }))

  return [...demo, ...added]
}

// Explain today's availability. A future reservation does not block today.
export function getAvailability(item: { id: string | undefined }, data: AppData, today = day(), availableIds?: Set<string>): Availability {
  const unit = data.equipment.find(row => String(row.id) === String(item.id))
  if (!unit) return { availableToday: false, label: 'Unavailable', note: 'No shared inventory record.' }

  const active = data.loans.find(loan => loan.equipmentId === unit.id && loan.status === 'active')
  if (active) return {
    availableToday: false,
    label: 'On loan',
    note: `Due ${displayDay(active.returnDate)}`
  }

  const reserved = data.loans.find(loan =>
    loan.equipmentId === unit.id && loan.status === 'reserved' &&
    loan.pickupDate <= today && loan.returnDate >= today
  )
  if (reserved) return { availableToday: false, label: 'Reserved', note: 'Reserved for today.' }

  if (unit.inquiryOnly) return {
    availableToday: false, label: 'Contact partner', note: 'Partner assistance is required.'
  }
  if (unit.status === 'hold') return { availableToday: false, label: 'On hold', note: '' }
  if (unit.status !== 'available') return { availableToday: false, label: 'Unavailable', note: '' }

  const ids = availableIds || new Set(availableEquipment(today, today, data).map(row => row.id))
  if (!ids.has(unit.id)) return {
    availableToday: false, label: 'Unavailable today', note: 'Check another date.'
  }

  const nextReservation = data.loans
    .filter(loan => loan.equipmentId === unit.id && loan.status === 'reserved' && loan.pickupDate > today)
    .sort((a, b) => a.pickupDate.localeCompare(b.pickupDate))[0]

  return {
    availableToday: true,
    label: 'Available today',
    note: nextReservation
      ? `Reserved from ${displayDay(nextReservation.pickupDate)}. Choose dates on the details page.`
      : ''
  }
}