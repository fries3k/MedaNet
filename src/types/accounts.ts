export type Contact = {
  name: string
  email: string
  phone: string
}

export type User = Contact & {
  id: string
  partnerId?: string
  // The classroom fixtures use their own sign-in check.
  salt?: number[]
  hash?: string
}

export type Partner = Contact & {
  id: string
  city: string
  address: string
  pickup: string
  hours: string
  categories: string[]
  delivery: boolean
  description: string
}

export type PartnershipApplication = {
  id: string
  userId: string
  role: string
  profile: Omit<Partner, 'id'>
  status: 'pending' | 'approved' | 'declined'
  created: string
  reason: string
  reviewed?: string
  partnerId?: string
}

export type SignInForm = { email: string, password: string }
export type RegistrationForm = Contact & SignInForm & { confirmation: string }
export type OrganizationForm = Omit<Partner, 'id' | 'categories'> & { categories: string }
