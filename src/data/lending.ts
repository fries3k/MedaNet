import type { EquipmentForm } from '../types/equipment'
import type { BorrowRequestForm, LendingRecords } from '../types/lending'
import { supabase } from '../lib/supabase'

export type EquipmentAction = 'edit' | 'hold' | 'archive' | 'restore' | 'inspect' | 'clean' | 'publish'
export type RequestAction = 'cancel' | 'approve' | 'decline'
export type LoanAction = 'extend' | 'pickup' | 'approve extension' | 'decline extension' | 'return' | 'archive'

type EquipmentChanges = Partial<EquipmentForm> & { replacement?: string, reason?: string, notes?: string }
type LoanChanges = {
  extensionId?: string
  date?: string
  reason?: string
  condition?: string
  accessories?: string
  decision?: string
  differences?: string
}

function isSnapshot(value: unknown): value is LendingRecords {
  return !!value && typeof value === 'object' && 'today' in value && typeof value.today === 'string'
    && 'requests' in value && Array.isArray(value.requests)
    && 'equipment' in value && Array.isArray(value.equipment)
    && 'loans' in value && Array.isArray(value.loans)
    && 'issues' in value && Array.isArray(value.issues)
    && 'offers' in value && Array.isArray(value.offers)
}

export async function loadLending(staff: boolean, signal: AbortSignal): Promise<LendingRecords> {
  const { data, error } = await supabase.rpc('lending_records', { p_staff: staff })
    .abortSignal(signal).returns<unknown>()
  if (error || !isSnapshot(data)) {
    throw new Error('Could not load lending records. Please try again.')
  }
  return data
}

// IDs identify the target only. PostgreSQL derives the acting account and
// organization, validates the current state and commits the entire action.
async function save(action: string, id: string | null, values: object = {}, signal?: AbortSignal) {
  const query = supabase.rpc('lending_action', { p_action: action, p_id: id, p_values: values })
  if (signal) query.abortSignal(signal)
  const { error } = await query
  if (!error) return
  if (error.code === 'P0001' || error.code === '42501') throw new Error(error.message)
  throw new Error('Could not confirm this change. Refresh to check the record before trying again.')
}

export function createBorrowRequest({ equipmentId, ...values }: BorrowRequestForm, signal?: AbortSignal) {
  return save('request', equipmentId, values, signal)
}

export function decideRequest(id: string, action: RequestAction, values: { reason?: string } = {}) {
  return save(action, id, values)
}

export function addEquipment(values: EquipmentForm) {
  return save('add', null, values)
}

export function updateEquipment(id: string, action: EquipmentAction, values: EquipmentChanges = {}) {
  const operation = action === 'archive' || action === 'restore' ? action + ' unit' : action
  return save(operation, id, values)
}

export function updateLoan(id: string, action: LoanAction, values: LoanChanges = {}) {
  return save(action === 'archive' ? 'archive loan' : action, id, values)
}

export function reportIssue(loanId: string, values: { type: string, notes: string, photo?: string }, asStaff = false) {
  return save(asStaff ? 'staff report' : 'report', loanId, values)
}

export function reviewIssue(id: string, values: { notes: string, status?: 'resolved' }) {
  return save(values.status === 'resolved' ? 'resolve' : 'review', id, { notes: values.notes })
}

export function updateCollection(offerId: string, action: 'recall' | 'collect', notes?: string) {
  return save(action, offerId, { notes })
}
