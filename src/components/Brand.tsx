import { Link } from 'react-router'

export default function Brand() {
  return (
    <Link to="/" aria-label="MedaNet home" className="brand">
      <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
        <path fill="currentColor" d="M4 9c8-1 13 3 16 9 3-6 8-10 16-9v8c0 9-9 15-16 18C13 32 4 26 4 17Z" />
        <path fill="#ED786D" d="M17 13C14 5 20 2 26 3c0 6-3 10-9 10Z" />
        <path d="m10 18 10 10 10-10" fill="none" stroke="var(--brand-vein)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>MedaNet</span>
    </Link>
  )
}
