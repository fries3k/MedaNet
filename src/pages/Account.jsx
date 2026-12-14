import { Link } from 'react-router'
import PageLayout, { PageSection } from '../components/PageLayout'

export function AccountEntry({ register = false }) {
  return (
    <PageLayout title={register ? 'Register' : 'Sign in'}>
      <Link className="text-link" to={register ? '/sign-in' : '/register'}>
        {register ? 'Sign in' : 'Create an account'}
      </Link>
    </PageLayout>
  )
}

export function AccountSettings() {
  return <PageLayout title="Account settings"><PageSection id="partner-application" title="Partner application" /></PageLayout>
}
