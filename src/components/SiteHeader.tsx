import type { KeyboardEvent } from 'react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import { useAccounts } from './Accounts'
import { signOut } from '../data/session'
import SectionNav from './SectionNav'
import Brand from './Brand'
import Icon from './Icon'
import { publicPages } from '../navigation'

export default function SiteHeader() {
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState('')
  const [scrolled, setScrolled] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const { user, partner, loading } = useAccounts()
  const [signingOut, setSigningOut] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [error, setError] = useState('')
  const accountToggle = useRef<HTMLButtonElement>(null)
  const navigate = useNavigate()

  function closeMenus() {
    setOpen(false)
    setExpanded('')
    setAccountOpen(false)
  }

  async function logout() {
    if (signingOut) return
    setSigningOut(true)
    setError('')
    try {
      await signOut()
      closeMenus()
      navigate('/sign-in', { replace: true })
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error))
    } finally {
      setSigningOut(false)
    }
  }

  useEffect(() => {
    function updateHeader() {
      setScrolled(window.scrollY > 20)
    }

    updateHeader()
    window.addEventListener('scroll', updateHeader, { passive: true })
    return () => window.removeEventListener('scroll', updateHeader)
  }, [])

  function handleKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape' && accountOpen) {
      setAccountOpen(false)
      accountToggle.current?.focus()
    } else if (event.key === 'Escape' && open) {
      setOpen(false)
      toggle.current?.focus()
    }
  }

  return (
    <header
      className={scrolled ? 'site-header is-scrolled' : 'site-header'}
      onKeyDown={handleKey}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) closeMenus()
      }}
    >
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="wrap header-inner">
        <Brand />
        <button ref={toggle} type="button" className="menu-toggle" aria-expanded={open}
          aria-controls="primary-nav" onClick={() => open ? closeMenus() : setOpen(true)}>
          Menu <Icon name={open ? 'close' : 'menu'} />
        </button>
        <nav id="primary-nav" aria-label="Main navigation" className={open ? 'primary-nav is-open' : 'primary-nav'}>
          {publicPages.map(page => (
            <SectionNav key={page.to} page={page} expanded={expanded === page.to}
              onExpand={setExpanded} onNavigate={closeMenus} />
          ))}
          {loading ? null : user ? (
            <div className="account-menu" onBlur={event => {
              if (!event.currentTarget.contains(event.relatedTarget)) setAccountOpen(false)
            }}>
              <button className="sign-in" ref={accountToggle} aria-expanded={accountOpen}
                aria-controls="account-links" onClick={() => setAccountOpen(!accountOpen)}>
                <Icon name="person" /> Account
              </button>
              <div id="account-links" hidden={!accountOpen}>
                <strong>{user.name}</strong>
                <Link to="/account/activity" onClick={closeMenus}>My activity</Link>
                <Link to="/account/settings" onClick={closeMenus}>Account settings</Link>
                {partner && <Link to="/partner/dashboard" onClick={closeMenus}>Partner dashboard</Link>}
                <button disabled={signingOut} onClick={logout}>Sign out</button>
                {error && <p role="alert">{error}</p>}
              </div>
            </div>
          ) : (
            <NavLink to="/sign-in" className="sign-in" onClick={closeMenus}>
              <Icon name="person" /> Sign in
            </NavLink>
          )}
        </nav>
      </div>
    </header>
  )
}
