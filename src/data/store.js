import { initialData, mergeCatalog } from './accountSeed.js'
import { partners } from './partners.js'

const dataKey = 'medanet.accounts.v1'
const sessionKey = 'medanet.session.v1'
const collections = ['users', 'applications', 'equipment', 'requests', 'offers', 'loans', 'issues', 'feedback']

export function check(condition, message) {
  if (!condition) throw new Error(message)
}

export function findById(rows, id) {
  const row = rows.find(item => String(item.id) === String(id))
  check(row, 'This record no longer exists.')
  return row
}

export function getPartners(data = readData()) {
  const byId = new Map(partners.map(p => [String(p.id), p]))
  for (const profile of Object.values(data.organizations)) {
    byId.set(String(profile.id), { ...byId.get(String(profile.id)), ...profile })
  }
  return [...byId.values()]
}

export function getEquipment() {
  return readData().equipment
}

export function getCurrentUser(data = readData()) {
  const id = localStorage.getItem(sessionKey)
  return data.users.find(user => user.id === id) ?? null
}

function save(data) {
  try {
    localStorage.setItem(dataKey, JSON.stringify(data))
  } catch {
    throw new Error('Could not save changes. Check browser storage or try a smaller photo.')
  }
}

export function readData() {
  const raw = localStorage.getItem(dataKey)
  if (raw === null) {
    const data = initialData()
    mergeCatalog(data)
    save(data)
    return data
  }
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    throw new Error('Account data is unreadable. Preserve the saved data and restore a valid backup.')
  }
  check(data?.version === 1 && data.organizations && typeof data.organizations === 'object' &&
    !Array.isArray(data.organizations) && collections.every(key => Array.isArray(data[key]) &&
      data[key].every(row => row?.id != null)), 'Unexpected account data format. No changes were saved.')
  if (mergeCatalog(data)) save(data)
  return data
}

// React listens for local writes here. Other tabs receive the browser's storage event.
const listeners = new Set()
export function subscribe(refresh) {
  listeners.add(refresh)
  window.addEventListener('storage', refresh)
  return () => {
    listeners.delete(refresh)
    window.removeEventListener('storage', refresh)
  }
}

function notify() {
  listeners.forEach(refresh => refresh())
}

export function setSession(id) {
  try {
    if (id) localStorage.setItem(sessionKey, id)
    else localStorage.removeItem(sessionKey)
  } catch {
    throw new Error('Could not change the session. Check your browser storage settings.')
  }
  notify()
}

// Each action edits a fresh copy. A thrown validation error discards the whole action.
export function updateData(change, requireLogin = true) {
  const data = readData()
  const user = getCurrentUser(data)
  check(!requireLogin || user, 'Please sign in first.')
  const result = change(data, user)
  save(data)
  notify()
  return result
}

export function createSessionUser(user) {
  const data = readData()
  check(!data.users.some(item => item.email === user.email), 'That email address is already registered.')
  data.users.push(user)
  save(data)
  try {
    setSession(user.id)
  } catch (error) {
    data.users.pop()
    save(data)
    throw error
  }
}
