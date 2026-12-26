import type { Partner, PartnershipApplication, User } from '../types/accounts'
import { supabase } from '../lib/supabase'

type ProfileRow = { id: string, name: string | null, phone: string | null, partner_id: string | null }
type ApplicationRow = Omit<Partner, 'id'> & {
  id: string
  user_id: string
  role: string
  status: PartnershipApplication['status']
  reason: string
  created_at: string
  reviewed_at: string | null
  partner_id: string | null
}

export type Account = {
  user: User | null
  partner?: Partner
  applications: PartnershipApplication[]
  directory: Partner[]
  loading: boolean
  error?: string
}

const visitor: Account = { user: null, applications: [], directory: [], loading: false }
// Only verified database results reach the synchronous lending and community actions.
// Supabase owns the persistent session. This snapshot lives in memory only.
let account: Account = { ...visitor, loading: true }
let sessionId: string | undefined
let revision = 0
let notify: (() => void) | undefined

export function getAccount() {
  return account
}

function publish(next: Account) {
  account = next
  notify?.()
}

async function loadDirectory() {
  const { data, error } = await supabase.from('partners')
    .select('id, name, city, address, pickup, hours, phone, email, categories, delivery, description')
    .returns<Partner[]>()
  if (error) throw new Error('Could not load the partner directory.')
  return data
}

async function loadAccount(id: string): Promise<Account> {
  // Verify the identity with Auth before using it. Ignore browser roles and signup metadata.
  const { data: auth, error } = await supabase.auth.getUser()
  if (error || auth.user?.id !== id || auth.user.is_anonymous) {
    throw new Error('Could not verify your session. Try again or sign out.')
  }

  const [profile, history, directory] = await Promise.all([
    supabase.from('profiles').select('id, name, phone, partner_id').eq('id', id).single<ProfileRow>(),
    supabase.from('partner_applications').select('*').eq('user_id', id)
      .order('created_at', { ascending: false }).returns<ApplicationRow[]>(),
    loadDirectory(),
  ])
  if (profile.error || profile.data.id !== id) throw new Error('Could not load your account profile.')
  if (history.error) throw new Error('Could not load your partnership applications.')

  const { name, phone, partner_id } = profile.data
  const partner = directory.find(row => row.id === partner_id)
  if (partner_id && !partner) throw new Error('Could not load your organization.')
  const user = { id, email: auth.user.email ?? '', name: name ?? '', phone: phone ?? '', partnerId: partner?.id }
  const applications = history.data.map(row => {
    const { id, user_id, role, status, reason, created_at, reviewed_at, partner_id, ...profile } = row
    return {
      id, userId: user_id, role, status, reason, profile, created: created_at,
      reviewed: reviewed_at ?? undefined, partnerId: partner_id ?? undefined,
    }
  })
  return { user, partner, applications, directory, loading: false }
}

async function refresh(id: string | undefined, request: number) {
  try {
    const next = id ? await loadAccount(id) : { ...visitor, directory: await loadDirectory() }
    // A sign-out or account switch invalidates all earlier responses.
    if (request === revision) publish(next)
  } catch (error) {
    if (request !== revision) return
    const message = error instanceof Error ? error.message : 'Could not load your account.'
    publish({ ...visitor, directory: account.directory, error: id ? message : undefined })
  }
}

export function refreshAccount() {
  if (account.error) publish({ ...visitor, directory: account.directory, loading: true })
  return refresh(sessionId, ++revision)
}

export function watchAccount(onChange: () => void) {
  notify = onChange
  let timer: ReturnType<typeof setTimeout> | undefined
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    // INITIAL_SESSION restores the account on refresh. Run queries outside
    // the Auth callback, including when another tab changes the session.
    const id = session?.user.id
    sessionId = id
    const request = ++revision
    clearTimeout(timer)
    if (!id || id !== account.user?.id) {
      publish({ ...visitor, directory: account.directory, loading: !!id })
    }
    timer = setTimeout(() => { void refresh(id, request) }, 0)
  })
  return () => {
    ++revision
    clearTimeout(timer)
    data.subscription.unsubscribe()
    notify = undefined
    sessionId = undefined
    account = { ...visitor, loading: true }
  }
}

export async function signOut() {
  const { error } = await supabase.auth.signOut({ scope: 'local' })
  if (error) throw new Error(error.message)
}
