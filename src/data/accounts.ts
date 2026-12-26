import type { Contact, OrganizationForm, RegistrationForm, SignInForm } from '../types/accounts'
import { supabase } from '../lib/supabase'
import { getAccount, refreshAccount } from './session'
import { check, getPartners } from './store'

function identity(values: Contact): Contact {
  const name = values.name.trim()
  const phone = values.phone.trim()
  const email = values.email.trim().toLowerCase()
  check(name.length >= 2, 'Enter a full name.')
  check(/^[+()\d .-]+$/.test(phone) && phone.replace(/\D/g, '').length >= 6, 'Enter a valid phone number.')
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Enter a valid email address.')
  return { name, phone, email }
}

export async function register(values: RegistrationForm) {
  const { name, phone, email } = identity(values)
  check(values.password.trim().length >= 8, 'Use at least eight characters for your password.')
  check(values.password === values.confirmation, 'The passwords do not match.')
  // The Auth trigger creates profiles. Never submit a role or partner ID here.
  const { data, error } = await supabase.auth.signUp({
    email, password: values.password, options: { data: { name, phone } },
  })
  if (error) throw new Error(error.message)
  check(data.session, 'Check your email to confirm your account before signing in.')
}

export async function signIn({ email, password }: SignInForm) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
  if (error) throw new Error(error.code === 'invalid_credentials' ? 'The email or password is incorrect.' : error.message)
}

export async function updateProfile(values: Contact) {
  const { user } = getAccount()
  check(user, 'Please sign in first.')
  const { name, phone, email } = identity(values)
  const { error } = await supabase.from('profiles').update({ name, phone })
    .eq('id', user.id).select('id').single()
  if (error) throw new Error('Could not save your personal details.')
  let message = 'Personal details saved.'
  if (email !== user.email) {
    check(getAccount().user?.id === user.id, 'Please sign in again.')
    const result = await supabase.auth.updateUser({ email })
    if (result.error) {
      await refreshAccount()
      throw new Error('Name and phone saved. Email change failed. ' + result.error.message)
    }
    if (result.data.user.email !== email) message = 'Name and phone saved. Check your email to confirm the change.'
  }
  await refreshAccount()
  return message
}

function publicProfile(values: OrganizationForm) {
  const profile = { ...identity(values), address: '', city: '', pickup: '', hours: '' }
  const categories = values.categories.split(',').map(value => value.trim()).filter(Boolean)
  check(categories.length, 'Enter at least one category.')
  for (const key of ['address', 'city', 'pickup', 'hours'] as const) {
    check(values[key]?.trim(), 'Complete all organization details.')
    profile[key] = values[key].trim()
  }
  return { ...profile, categories, description: values.description?.trim() || '', delivery: !!values.delivery }
}

export function organizationName(name: string) {
  return name.trim().replace(/\s+/g, ' ').toLowerCase()
}

export async function applyForPartnership(values: OrganizationForm & { role: string }) {
  const { user, applications, directoryError } = getAccount()
  if (directoryError) throw new Error(directoryError)
  check(user, 'Please sign in first.')
  check(!user.partnerId && !applications.some(a => a.status === 'pending'),
    'An application is already pending or approved.')
  const profile = publicProfile(values)
  check(values.role?.trim(), 'Enter your role.')
  check(!getPartners().some(p => organizationName(p.name) === organizationName(profile.name)),
    'This organization is already listed. Contact its existing team.')
  // role describes the applicant's job. Auth and database defaults set the owner and status.
  const { error } = await supabase.from('partner_applications').insert({ ...profile, role: values.role.trim() })
  if (error?.code === '23505') {
    await refreshAccount()
    throw new Error('An application is already pending.')
  }
  if (error) throw new Error('Could not submit your application. Check the organization details and try again.')
  await refreshAccount()
}

export async function editOrganization(values: Omit<OrganizationForm, 'name'>) {
  const { partner } = getAccount()
  check(partner, 'Only approved staff can change the organization.')
  const { name: _name, ...details } = publicProfile({ ...values, name: partner.name })
  const { error } = await supabase.from('partners').update(details).eq('id', partner.id).select('id').single()
  if (error) throw new Error('Could not save your organization details.')
  await refreshAccount()
}
