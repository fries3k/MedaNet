import type { Contact, OrganizationForm } from '../types/accounts'
import { Link, Navigate, useLocation } from 'react-router'
import { AccountStatus, useAccounts } from '../components/Accounts'
import AccountForm, { textField, type FormField, type FormValues } from '../components/AccountForm'
import { signIn, register as createAccount, updateProfile, applyForPartnership, editOrganization } from '../data/accounts'

function contact(values: FormValues): Contact {
  return { name: textField(values, 'name'), email: textField(values, 'email'), phone: textField(values, 'phone') }
}

function organization(values: FormValues): OrganizationForm {
  return {
    ...contact(values),
    address: textField(values, 'address'),
    city: textField(values, 'city'),
    pickup: textField(values, 'pickup'),
    hours: textField(values, 'hours'),
    categories: textField(values, 'categories'),
    description: textField(values, 'description'),
    delivery: values.delivery === true,
  }
}

const personalFields: FormField[] = [['name', 'Full name'], ['phone', 'Phone', 'tel'], ['email', 'Email', 'email']]
const organizationFields: FormField[] = [
  ['city', 'City or service area'], ['address', 'Address'], ['pickup', 'Pickup point and instructions'],
  ['hours', 'Opening hours'], ['phone', 'Public phone', 'tel'], ['email', 'Public email', 'email'],
  ['categories', 'Accepted categories (comma-separated)'], ['description', 'Public description', 'textarea', true],
  ['delivery', 'Delivery by arrangement in addition to pickup', 'checkbox', true],
]

export function AccountEntry({ register = false }: { register?: boolean }) {
  const { user, loading, error } = useAccounts()
  const { state } = useLocation()
  const destination: unknown = state
  const from = destination && typeof destination === 'object' && 'from' in destination ? destination.from : undefined
  const internal = typeof from === 'string' && /^\/(?!\/)/.test(from) && !from.includes('\\') &&
    !/[\r\n\t]/.test(from) && !/^\/(sign-in|register)([/?#]|$)/.test(from)
  if (loading || error) return <AccountStatus />
  if (user) return <Navigate replace to={internal ? from : '/account/activity'} />

  const fields: FormField[] = register ? [
    ...personalFields, ['password', 'Password (at least 8 characters)', 'password'],
    ['confirmation', 'Confirm password', 'password'],
  ] : [['email', 'Email', 'email'], ['password', 'Password', 'password']]

  function save(values: FormValues) {
    const password = textField(values, 'password')
    if (register) return createAccount({ ...contact(values), password, confirmation: textField(values, 'confirmation') })
    return signIn({ email: textField(values, 'email'), password })
  }

  return (
    <article className="wrap accounts auth-page">
      <div className="auth-intro">
        <h1>{register ? 'Create an account' : 'Sign in'}</h1>
        <p>{register ? 'Keep your requests, loans and contributions together.' :
          'Manage your loans, track offers and take part in the community.'}</p>
      </div>
      <div className="account-panel">
        <AccountForm fields={fields} submit={register ? 'Create account' : 'Sign in'}
          onSave={save} />
        <p>{register ? 'Already registered?' : 'New to MedaNet?'}{' '}
          <Link className="text-link" state={state} to={register ? '/sign-in' : '/register'}>
            {register ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      </div>
    </article>
  )
}

export function AccountSettings() {
  const { user, applications, partner } = useAccounts()
  if (!user) return null
  const application = applications[0] // Supabase returns the newest submission first.
  const profile = partner || application?.profile
  const initial = { ...profile, categories: profile?.categories.join(', '), role: application?.role }

  return (
    <article className="wrap accounts settings-page">
      <h1>Account settings</h1>
      <section className="account-panel">
        <h2>Personal details</h2>
        <p>These details belong to your account. Your name appears on community posts and comments.</p>
        <AccountForm initial={user} fields={personalFields} submit="Save personal details"
          onSave={values => updateProfile(contact(values))} />
      </section>
      <section id="partner-application" className="account-panel">
        <h2>{partner ? partner.name : 'Become a lending partner'}</h2>
        {application && <p role="status"><strong className="status-label">{application.status}</strong> {application.reason}</p>}
        {partner ? (
          <>
            <p>These details appear in the <Link className="text-link" to={`/partners/${partner.id}`}>public partner profile</Link>.</p>
            <AccountForm key={partner.id} initial={initial} fields={organizationFields} submit="Save organization"
              onSave={values => editOrganization(organization(values))} success="Organization profile updated." />
          </>
        ) : application?.status === 'pending' ? (
          <p>{application.profile.name} is awaiting review. Your personal account remains available.</p>
        ) : (
          <>
            <p>Apply for an organization that manages loans. You can offer equipment with a personal account.</p>
            <AccountForm initial={initial} fields={[['name', 'Organization name'], ['role', 'Your role'], ...organizationFields]}
              submit={application ? 'Resubmit application' : 'Submit application'} onSave={values => applyForPartnership({ ...organization(values), role: textField(values, 'role') })} />
          </>
        )}
      </section>
    </article>
  )
}
