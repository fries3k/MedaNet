import type { ReactNode } from 'react'
import type { User, Partner } from '../types/accounts'
import type { AppData } from '../types/storage'
import { createContext, useContext, useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import { getCurrentUser, getPartners, readData, subscribe } from '../data/store'

type AccountsValue = {
  data: AppData
  user: User | null
  partner: Partner | undefined
  partners: Partner[]
}

const Accounts = createContext<AccountsValue | null>(null)

function snapshot(): AccountsValue | { error: string } {
  try {
    const data = readData()
    const user = getCurrentUser(data)
    const partners = getPartners(data)
    const partner = partners.find(item => item.id === user?.partnerId)
    return { data, user, partner, partners }
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) }
  }
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(snapshot)
  useEffect(() => subscribe(() => setState(snapshot())), [])

  if ('error' in state) {
    return <main className="wrap interior-page"><p role="alert">{state.error}</p>
      <button className="btn" onClick={() => setState(snapshot())}>Try again</button>
    </main>
  }
  return <Accounts.Provider value={state}>{children}</Accounts.Provider>
}

export function useAccounts() {
  const context = useContext(Accounts)
  if (!context) throw new Error('AccountProvider is missing.')
  return context
}

export function RequireAccount({ staff = false, children }: { staff?: boolean, children: ReactNode }) {
  const { user, partner } = useAccounts()
  const { pathname, search, hash } = useLocation()
  if (!user) return <Navigate replace to="/sign-in" state={{ from: pathname + search + hash }} />
  if (staff && !partner) return <Navigate replace to="/account/activity" />
  return children
}
