import { useCallback, useEffect, useState } from 'react'
import type { Availability, CatalogItem } from '../types/equipment'
import { supabase } from '../lib/supabase'
import { displayDay, validDay } from './dates'

type CatalogRow = {
  id: string
  partner_id: string
  name: string
  category: string
  condition: string
  model: string
  size: string
  accessories: string
  description: string
  inquiry_only: boolean
  accepts_requests: boolean
  checked_on: string
  availability: string
  notice_date: string | null
  photo: string | null
}

export type PublicItem = CatalogItem & {
  inquiryOnly: boolean
  acceptsRequests: boolean
  checkedOn: string
  availability: Availability
}

function toItem(row: CatalogRow): PublicItem {
  const label = row.availability
  const date = row.notice_date && displayDay(row.notice_date)
  let note = ''
  if (label === 'On loan' && date) note = 'Due ' + date
  if (label === 'Reserved') note = 'Reserved for today.'
  if (label === 'Contact partner') note = 'Partner assistance is required.'
  if (label === 'Unavailable today') note = 'Check another date.'
  if (label === 'Available today' && date) {
    note = 'Reserved from ' + date + '. Choose dates on the details page.'
  }
  // The RPC returns only public copy keys or existing inline stock images.
  const photo = row.photo?.startsWith('published/')
    ? supabase.storage.from('equipment-photos').getPublicUrl(row.photo).data.publicUrl
    : row.photo?.startsWith('data:image/') ? row.photo : undefined
  return {
    photo, id: row.id, partnerId: row.partner_id, name: row.name, category: row.category,
    condition: row.condition, description: row.description, model: row.model,
    size: row.size, accessories: row.accessories, inquiryOnly: row.inquiry_only,
    acceptsRequests: row.accepts_requests, checkedOn: row.checked_on,
    availability: { availableToday: label === 'Available today', label, note },
  }
}

export async function loadCatalog(id?: string, partnerId?: string, signal?: AbortSignal) {
  const query = supabase.rpc('catalog_with_images', {
    p_equipment_id: id ?? null, p_partner_id: partnerId ?? null,
  })
  if (signal) query.abortSignal(signal)
  const { data, error } = await query.returns<CatalogRow[]>()
  if (error || !Array.isArray(data)) throw new Error('Could not load the equipment catalogue.')
  return data.map(toItem)
}

export async function checkAvailability(id: string, pickup: string, due: string, signal?: AbortSignal) {
  if (!validDay(pickup) || !validDay(due) || pickup > due) return false
  const query = supabase.rpc('equipment_available', {
    p_equipment_id: id, p_pickup: pickup, p_return: due,
  })
  if (signal) query.abortSignal(signal)
  const { data, error } = await query.returns<boolean>()
  if (error || typeof data !== 'boolean') throw new Error('Could not check availability. Please try again.')
  return data
}

// Keep results tied to the exact route or date range. A previous response
// must never enable submission for a different unit or a newly edited date.
function useQuery<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [result, setResult] = useState<{ request: typeof load, data?: T, error?: string }>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    async function run() {
      try {
        const data = await load(controller.signal)
        if (!controller.signal.aborted) setResult({ request: load, data })
      } catch (error) {
        if (!controller.signal.aborted) {
          setResult({ request: load, error: error instanceof Error ? error.message : 'Could not load data.' })
        }
      }
    }
    void run()
    // Recheck after returning from a different tab, including a staff action.
    const onFocus = () => setAttempt(value => value + 1)
    window.addEventListener('focus', onFocus)
    return () => {
      controller.abort()
      window.removeEventListener('focus', onFocus)
    }
  }, [load, attempt])

  function retry() {
    setResult(undefined)
    setAttempt(value => value + 1)
  }
  const current = result?.request === load ? result : undefined
  return { data: current?.data, error: current?.error, loading: !current, retry }
}

export function useCatalog(id?: string, partnerId?: string) {
  return useQuery(useCallback((signal: AbortSignal) => loadCatalog(id, partnerId, signal), [id, partnerId]))
}

export function useAvailability(id: string | undefined, pickup: string, due: string) {
  return useQuery(useCallback(async (signal: AbortSignal) => {
    if (!id) return false
    return checkAvailability(id, pickup, due, signal)
  }, [id, pickup, due]))
}
