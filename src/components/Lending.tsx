import type { ReactNode } from 'react'
import type { LendingRecords } from '../types/lending'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { prepareLegacyPhoto } from '../data/catalogPhotos'
import { loadLending } from '../data/lending'
import { useAccounts } from './Accounts'

const Lending = createContext<{ data: LendingRecords, refresh: () => Promise<void> } | null>(null)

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
  const { partner } = useAccounts()
  const [data, setData] = useState<LendingRecords>()
  const [error, setError] = useState('')
  const [photoError, setPhotoError] = useState(false)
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
      setData(records)
      if (staff) {
        setPhotoError(false)
        for (const offer of records.offers) {
          if (controller.signal.aborted) break
          try {
            await prepareLegacyPhoto(offer)
          } catch {
            if (!controller.signal.aborted) setPhotoError(true)
          }
        }
      }
    } catch {
      if (controller.signal.aborted) return
      setData(undefined)
      setError('Could not load lending records. Check your connection and try again.')
    }
  }, [staff])

  useEffect(() => {
    mounted.current = true
    void refresh()
    window.addEventListener('focus', refresh)
    return () => {
      mounted.current = false
      pending.current?.abort()
      window.removeEventListener('focus', refresh)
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
    {photoError && <p role="alert">Could not prepare a previously authorized photo. Refresh to retry.</p>}
    {children}
  </Lending.Provider>
}
