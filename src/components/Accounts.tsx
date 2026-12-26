import type { ReactNode } from 'react'
import { createContext, useContext, useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import { getAccount, refreshAccount, signOut, watchAccount, type Account } from '../data/session'

const Accounts = createContext<Account | null>(null)

export function AccountProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(getAccount)
  useEffect(() => watchAccount(() => setState(getAccount())), [])
  return <Accounts.Provider value={state}>{children}</Accounts.Provider>
}

export function useAccounts() {
  const context = useContext(Accounts)
  if (!context) throw new Error('AccountProvider is missing.')
  return context
}

// Public pages remain usable even if a saved session cannot be verified.
export function AccountStatus() {
  const { error } = useAccounts()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function logout() {
    setBusy(true)
    try {
      await signOut()
    } catch {
      setMessage('Could not sign out. Try again.')
    } finally {
      setBusy(false)
    }
  }
  return <article className="wrap interior-page">
    {!error ? <p role="status">Loading your account…</p> : <>
      <p role="alert">{message || error}</p>
      <button className="btn" disabled={busy} onClick={() => void refreshAccount()}>Try again</button>
      <button className="btn" disabled={busy} onClick={logout}>Sign out</button>
    </>}
  </article>
}

export function RequireAccount({ staff = false, children }: { staff?: boolean, children: ReactNode }) {
  const { user, partner, loading, error } = useAccounts()
  const { pathname, search, hash } = useLocation()
  if (loading || error) return <AccountStatus />
  if (!user) return <Navigate replace to="/sign-in" state={{ from: pathname + search + hash }} />
  if (staff && !partner) return <Navigate replace to="/account/activity" />
  return children
}
