import { Link, Navigate, useLocation } from 'react-router'
import { useAccounts } from '../components/Accounts'
import AccountForm from '../components/AccountForm'
import { signIn, register as createAccount, updateProfile, applyForPartnership, editOrganization } from '../data/accounts'

const personalFields = [['name', 'Full name'], ['phone', 'Phone', 'tel'], ['email', 'Email', 'email']]
const organizationFields = [
  ['city', 'City or service area'], ['address', 'Address'], ['pickup', 'Pickup point and instructions'],
  ['hours', 'Opening hours'], ['phone', 'Public phone', 'tel'], ['email', 'Public email', 'email'],
  ['categories', 'Accepted categories (comma-separated)'], ['description', 'Public description', 'textarea', true],
  ['delivery', 'Delivery by arrangement in addition to pickup', 'checkbox', true],
]

export function AccountEntry({ register = false }) {
  const { user } = useAccounts()
  const { state } = useLocation()
  const from = state?.from
  const internal = typeof from === 'string' && /^\/(?!\/)/.test(from) && !from.includes('\\') &&
    !/[\r\n\t]/.test(from) && !/^\/(sign-in|register)([/?#]|$)/.test(from)
  if (user) return <Navigate replace to={internal ? from : '/account/activity'} />

  const fields = register ? [
    ...personalFields, ['password', 'Password (at least 8 characters)', 'password'],
    ['confirmation', 'Confirm password', 'password'],
  ] : [['email', 'Email', 'email'], ['password', 'Password', 'password']]

  return (
    <article className="wrap accounts auth-page">
      <div className="auth-intro">
        <h1>{register ? 'Create an account' : 'Sign in'}</h1>
        <p>{register ? 'Keep your requests, loans and contributions together.' :
          'Manage your loans, track offers and take part in the community.'}</p>
      </div>
      <div className="account-panel">
        <AccountForm fields={fields} submit={register ? 'Create account' : 'Sign in'}
          onSave={register ? createAccount : signIn} />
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
  const { user, data, partner } = useAccounts()
  const application = data.applications.find(a => a.userId === user.id)
  const profile = partner || application?.profile
  const initial = { ...profile, categories: profile?.categories.join(', '), role: application?.role }

  return (
    <article className="wrap accounts settings-page">
      <h1>Account settings</h1>
      <section className="account-panel">
        <h2>Personal details</h2>
        <p>These details belong to your account. Your name appears on community posts and comments.</p>
        <AccountForm initial={user} fields={personalFields} submit="Save personal details"
          onSave={updateProfile} success="Personal details saved." />
      </section>
      <section id="partner-application" className="account-panel">
        <h2>{partner ? partner.name : 'Become a lending partner'}</h2>
        {application && <p role="status"><strong className="status-label">{application.status}</strong> {application.reason}</p>}
        {partner ? (
          <>
            <p>These details appear in the <Link className="text-link" to={`/partners/${partner.id}`}>public partner profile</Link>.</p>
            <AccountForm key={partner.id} initial={initial} fields={organizationFields} submit="Save organization"
              onSave={editOrganization} success="Organization profile updated." />
          </>
        ) : application?.status === 'pending' ? (
          <p>{profile.name} is awaiting review. Your personal account remains available.</p>
        ) : (
          <>
            <p>Apply for an organization that manages loans. You can offer equipment with a personal account.</p>
            <AccountForm initial={initial} fields={[['name', 'Organization name'], ['role', 'Your role'], ...organizationFields]}
              submit={application ? 'Resubmit application' : 'Submit application'} onSave={applyForPartnership} />
          </>
        )}
      </section>
    </article>
  )
}
