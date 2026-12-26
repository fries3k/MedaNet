import type { User } from '../types/accounts'
import type { Offer } from '../types/lending'
import { initialOffers } from './accountSeed'
import { getAccount } from './session'

const dataKey = 'medanet.accounts.v1'
const offersKey = 'medanet.offers.v1'

export function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

export function findById<T extends { id: string }>(rows: T[], id: string): T {
  const row = rows.find(item => String(item.id) === String(id))
  check(row, 'This record no longer exists.')
  return row
}

export function getPartners() {
  return getAccount().partners
}

export function getCurrentUser() {
  return getAccount().user
}

// Keep the v1 browser snapshot untouched. Only unmigrated offer records
// are carried forward, never local inventory, staff IDs or lending history.
export function readOffers(): Offer[] {
  const saved = localStorage.getItem(offersKey)
  const legacy = saved === null ? localStorage.getItem(dataKey) : null
  const offers: unknown = saved !== null ? JSON.parse(saved)
    : legacy !== null ? JSON.parse(legacy).offers : initialOffers()
  check(Array.isArray(offers) && offers.every(row => row && typeof row.id === 'string'),
    'Could not read browser offers. No changes were saved.')
  // These two demo handovers already have real foreign keys in Supabase.
  return offers.filter(row => row.id !== 'O-03' && row.id !== 'O-04')
}

export function updateOffers<T>(change: (offers: Offer[], user: User) => T): T {
  const user = getCurrentUser()
  check(user, 'Please sign in first.')
  const offers = readOffers()
  const result = change(offers, user)
  try {
    localStorage.setItem(offersKey, JSON.stringify(offers))
  } catch {
    throw new Error('Could not save changes. Check browser storage or try a smaller photo.')
  }
  return result
}
