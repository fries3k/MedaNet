import type { User } from '../types/accounts'
import type { AppData } from '../types/storage'
import { initialData, mergeCatalog } from './accountSeed'
import { partners } from './partners'

const dataKey = 'medanet.accounts.v1'
const sessionKey = 'medanet.session.v1'
const collections = ['users', 'applications', 'equipment', 'requests', 'offers', 'loans', 'issues']

export function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

export function findById<T extends { id: string }>(rows: T[], id: string): T {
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

function save(data: AppData) {
  try {
    localStorage.setItem(dataKey, JSON.stringify(data))
  } catch {
    throw new Error('Could not save changes. Check browser storage or try a smaller photo.')
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// Keep the v1 format check compatible with older records and missing optional fields.
function isAppData(value: unknown): value is AppData {
  if (!isObject(value) || value.version !== 1 || !isObject(value.organizations)) return false
  return collections.every(key => {
    const rows: unknown = value[key]
    return Array.isArray(rows) && rows.every((row: unknown) => isObject(row) && row.id != null)
  })
}

export function readData(): AppData {
  const raw = localStorage.getItem(dataKey)
  if (raw === null) {
    const data = initialData()
    mergeCatalog(data)
    save(data)
    return data
  }
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    throw new Error('Account data is unreadable. Preserve the saved data and restore a valid backup.')
  }
  check(isAppData(data), 'Unexpected account data format. No changes were saved.')
  // Load only current fields so obsolete collections disappear on the next save.
  const { version, catalogVersion, users, organizations, applications, equipment, requests, offers, loans, issues } = data
  const current = { version, catalogVersion, users, organizations, applications, equipment, requests, offers, loans, issues }
  if (mergeCatalog(current)) save(current)
  return current
}

// React listens for local writes here. Other tabs receive the browser's storage event.
const listeners = new Set<() => void>()
export function subscribe(refresh: () => void) {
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

export function setSession(id: string | null) {
  try {
    if (id) localStorage.setItem(sessionKey, id)
    else localStorage.removeItem(sessionKey)
  } catch {
    throw new Error('Could not change the session. Check your browser storage settings.')
  }
  notify()
}

// Each action edits a fresh copy. A thrown validation error discards the whole action.
export function updateData<T>(change: (data: AppData, user: User) => T): T
export function updateData<T>(change: (data: AppData) => T, requireLogin: false): T
export function updateData<T>(...args:
  | [(data: AppData, user: User) => T]
  | [(data: AppData) => T, false]
): T {
  const data = readData()
  const user = getCurrentUser(data)
  let result: T
  if (args.length === 2) {
    result = args[0](data)
  } else {
    check(user, 'Please sign in first.')
    result = args[0](data, user)
  }
  save(data)
  notify()
  return result
}

export function createSessionUser(user: User) {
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
