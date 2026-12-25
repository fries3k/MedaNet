import type { KeyboardEvent } from 'react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import { useAccounts } from './Accounts'
import { setSession } from '../data/store'
import Brand from './Brand'
import Icon from './Icon'
import { publicPages } from '../navigation'

export default function SiteHeader() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const { user, partner } = useAccounts()
  const [accountOpen, setAccountOpen] = useState(false)
  const [error, setError] = useState('')
  const accountToggle = useRef<HTMLButtonElement>(null)
  const navigate = useNavigate()

  function closeMenus() {
    setOpen(false)
    setAccountOpen(false)
  }

  function signOut() {
    try {
      setSession(null)
      closeMenus()
      navigate('/sign-in', { replace: true })
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error))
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
          {publicPages.map(({ to, label }) => (
            <NavLink to={to} end={to === '/'} key={to} onClick={closeMenus}>{label}</NavLink>
          ))}
          {user ? (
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
                <button onClick={signOut}>Sign out</button>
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
