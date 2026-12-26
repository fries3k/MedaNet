import { refreshAccount } from '../data/session'

type StatusProps = {
  error?: string
  retry?: () => void
  loading?: string
}

export default function PublicStatus({ error, retry = refreshAccount, loading = 'Loading partners…' }: StatusProps) {
  if (!error) return <p role="status">{loading}</p>
  return <>
    <p role="alert">{error}</p>
    <button type="button" className="btn" onClick={retry}>Try again</button>
  </>
}
