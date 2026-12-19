import { createContext, useContext, useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import { getCurrentUser, getPartners, readData, subscribe } from '../data/store'

const Accounts = createContext(null)

function snapshot() {
  try {
    const data = readData()
    const user = getCurrentUser(data)
    const partners = getPartners(data)
    const partner = partners.find(item => item.id === user?.partnerId)
    return { data, user, partner, partners }
  } catch (error) {
    return { error: error.message }
  }
}

export function AccountProvider({ children }) {
  const [state, setState] = useState(snapshot)
  useEffect(() => subscribe(() => setState(snapshot())), [])

  if (state.error) {
    return <main className="wrap interior-page"><p role="alert">{state.error}</p>
      <button className="btn" onClick={() => setState(snapshot())}>Try again</button>
    </main>
  }
  return <Accounts.Provider value={state}>{children}</Accounts.Provider>
}

export function useAccounts() {
  return useContext(Accounts)
}

export function RequireAccount({ staff = false, children }) {
  const { user, partner } = useAccounts()
  const { pathname, search, hash } = useLocation()
  if (!user) return <Navigate replace to="/sign-in" state={{ from: pathname + search + hash }} />
  if (staff && !partner) return <Navigate replace to="/account/activity" />
  return children
}
