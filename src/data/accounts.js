import { matchesFixture } from './accountSeed.js'
import { check, createSessionUser, findById, getPartners, readData, setSession, updateData } from './store.js'
import { day } from './dates.js'

export { getCurrentUser, getEquipment, getPartners } from './store.js'
export { availableEquipment } from './availability.js'
export { createBorrowRequest, createOffer } from './lending.js'

function identity(values) {
  const name = values.name.trim()
  const phone = values.phone.trim()
  const email = values.email.trim().toLowerCase()
  check(name.length >= 2, 'Enter a full name.')
  check(/^[+()\d .-]+$/.test(phone) && phone.replace(/\D/g, '').length >= 6, 'Enter a valid phone number.')
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Enter a valid email address.')
  return { name, phone, email }
}

// Derive a verifier locally. Each registration has its own random salt.
async function verifier(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: new Uint8Array(salt),
  }, key, 256)
  return btoa(String.fromCharCode(...new Uint8Array(bits)))
}

export async function register(values) {
  const profile = identity(values)
  check(values.password.trim().length >= 8, 'Use at least eight characters for your password.')
  check(values.password === values.confirmation, 'The passwords do not match.')
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)))
  const hash = await verifier(values.password, salt)
  createSessionUser({ ...profile, id: crypto.randomUUID(), salt, hash })
}

export async function signIn({ email, password }) {
  const user = readData().users.find(row => row.email === email.trim().toLowerCase())
  const valid = user?.hash ? await verifier(password, user.salt) === user.hash : matchesFixture(user?.id, password)
  check(valid, 'The email or password is incorrect.')
  setSession(user.id)
}

export function updateProfile(values) {
  updateData((data, user) => {
    const profile = identity(values)
    check(!data.users.some(row => row.id !== user.id && row.email === profile.email), 'That email address is already registered.')
    Object.assign(user, profile)
  })
}

function publicProfile(values) {
  const profile = identity(values)
  const categories = values.categories.split(',').map(value => value.trim()).filter(Boolean)
  check(categories.length, 'Enter at least one category.')
  for (const key of ['address', 'city', 'pickup', 'hours']) {
    check(values[key]?.trim(), 'Complete all organization details.')
    profile[key] = values[key].trim()
  }
  return { ...profile, categories, description: values.description?.trim() || '', delivery: !!values.delivery }
}

export function organizationName(name) {
  return name.trim().replace(/\s+/g, ' ').toLowerCase()
}

export function applyForPartnership(values) {
  updateData((data, user) => {
    check(!user.partnerId && !data.applications.some(a => a.userId === user.id && a.status === 'pending'),
      'An application is already pending or approved.')
    const profile = publicProfile(values)
    check(values.role?.trim(), 'Enter your role.')
    check(!getPartners(data).some(p => organizationName(p.name) === organizationName(profile.name)),
      'This organization is already listed. Contact its existing team.')
    data.applications.unshift({
      id: crypto.randomUUID(), userId: user.id, role: values.role.trim(), profile,
      status: 'pending', created: day(), reason: '',
    })
  })
}

export function editOrganization(values) {
  updateData((data, user) => {
    check(user.partnerId, 'Only approved staff can change the organization.')
    const partner = findById(getPartners(data), user.partnerId)
    const profile = publicProfile({ ...values, name: partner.name })
    data.organizations[partner.id] = { ...profile, id: partner.id }
    data.equipment.filter(unit => unit.partnerId === partner.id).forEach(unit => { unit.city = profile.city })
  })
}
