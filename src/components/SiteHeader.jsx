import { useEffect, useRef, useState } from 'react'
import { NavLink } from 'react-router'
import Brand from './Brand'
import Icon from './Icon'
import { publicPages } from '../navigation'

export default function SiteHeader() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const toggle = useRef(null)

  useEffect(() => {
    function updateHeader() {
      setScrolled(window.scrollY > 20)
    }

    updateHeader()
    window.addEventListener('scroll', updateHeader, { passive: true })
    return () => window.removeEventListener('scroll', updateHeader)
  }, [])

  function handleKey(event) {
    if (event.key === 'Escape' && open) {
      setOpen(false)
      toggle.current.focus()
    }
  }

  return (
    <header
      className={scrolled ? 'site-header is-scrolled' : 'site-header'}
      onKeyDown={handleKey}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
    >
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="wrap header-inner">
        <Brand />
        <button ref={toggle} type="button" className="menu-toggle" aria-expanded={open}
          aria-controls="primary-nav" onClick={() => setOpen(!open)}>
          Menu <Icon name={open ? 'close' : 'menu'} />
        </button>
        <nav id="primary-nav" aria-label="Main navigation" className={open ? 'primary-nav is-open' : 'primary-nav'}>
          {publicPages.map(({ to, label }) => (
            <NavLink to={to} end={to === '/'} key={to} onClick={() => setOpen(false)}>{label}</NavLink>
          ))}
          <NavLink to="/sign-in" className="sign-in" onClick={() => setOpen(false)}>
            <Icon name="person" /> Sign in
          </NavLink>
        </nav>
      </div>
    </header>
  )
}
