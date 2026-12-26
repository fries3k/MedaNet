import type { ReactNode } from 'react'
import type { LendingRecords, Offer } from '../types/lending'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { loadLending } from '../data/lending'
import { readOffers } from '../data/store'
import { useAccounts } from './Accounts'

type Snapshot = LendingRecords & { offers: Offer[], offerError?: string }
const Lending = createContext<{ data: Snapshot, refresh: () => Promise<void> } | null>(null)

export function useLending() {
  const value = useContext(Lending)
  if (!value) throw new Error('LendingProvider is missing.')
  return value
}

export function LendingProvider({ staff = false, children }: { staff?: boolean, children: ReactNode }) {
  const { user, partner } = useAccounts()
  if (!user || (staff && !partner)) return null
  // Drop all previous records immediately on account or workspace changes.
  return <WorkspaceData key={user.id + ':' + (staff ? partner?.id : 'personal')} staff={staff}>
    {children}
  </WorkspaceData>
}

function WorkspaceData({ staff, children }: { staff: boolean, children: ReactNode }) {
  const { user, partner } = useAccounts()
  const [data, setData] = useState<Snapshot>()
  const [error, setError] = useState('')
  const pending = useRef<AbortController | null>(null)
  const mounted = useRef(false)

  const refresh = useCallback(async () => {
    if (!mounted.current) return
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    setError('')
    try {
      const records = await loadLending(staff, controller.signal)
      if (controller.signal.aborted) return
      let offers = records.linkedOffers
      let offerError: string | undefined
      try {
        const local = readOffers().filter(row => staff ? row.partnerId === partner?.id : row.userId === user?.id)
        offers = [...local.filter(row => !records.linkedOffers.some(saved => saved.id === row.id)), ...records.linkedOffers]
      } catch {
        offerError = 'Could not read browser offers. Your saved records were left untouched.'
      }
      setData({ ...records, offers, offerError })
    } catch {
      if (controller.signal.aborted) return
      setData(undefined)
      setError('Could not load lending records. Check your connection and try again.')
    }
  }, [staff, user?.id, partner?.id])

  useEffect(() => {
    mounted.current = true
    void refresh()
    window.addEventListener('focus', refresh)
    function onStorage(event: StorageEvent) {
      if (event.key === 'medanet.offers.v1') void refresh()
    }
    window.addEventListener('storage', onStorage)
    return () => {
      mounted.current = false
      pending.current?.abort()
      window.removeEventListener('focus', refresh)
      window.removeEventListener('storage', onStorage)
    }
  }, [refresh])

  if (!data) return <article className="wrap accounts workspace">
    <h1>{staff ? partner?.name : 'My activity'}</h1>
    {error ? <>
      <p role="alert">{error}</p>
      <button type="button" className="btn" onClick={refresh}>Try again</button>
    </> : <p role="status">Loading lending records…</p>}
  </article>

  return <Lending.Provider value={{ data, refresh }}>
    {data.offerError && <p role="alert" className="wrap">{data.offerError}</p>}
    {children}
  </Lending.Provider>
}
