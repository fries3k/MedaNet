import { useRef } from 'react'
import { Link, NavLink } from 'react-router'
import type { PublicPage } from '../navigation'

type SectionNavProps = {
  page: PublicPage
  expanded: boolean
  onExpand: (to: string) => void
  onNavigate: () => void
}

export default function SectionNav({ page, expanded, onExpand, onNavigate }: SectionNavProps) {
  const toggle = useRef<HTMLButtonElement>(null)
  const { to, label, links } = page
  const mainLink = <NavLink to={to} end={to === '/'} onClick={onNavigate}>{label}</NavLink>
  if (!links) return mainLink

  const id = 'sections-' + to.slice(1)
  return (
    <div className="nav-group"
      onPointerEnter={event => {
        if (event.pointerType === 'mouse' && window.matchMedia('(min-width: 1001px)').matches) {
          onExpand(to)
        }
      }}
      onPointerLeave={event => {
        if (expanded && event.pointerType === 'mouse' && window.matchMedia('(min-width: 1001px)').matches
          && !event.currentTarget.querySelector('.section-nav :focus')) onExpand('')
      }}
      onBlur={event => {
        if (expanded && !event.currentTarget.contains(event.relatedTarget)) onExpand('')
      }}
      onKeyDown={event => {
        if (event.key === 'Escape' && expanded) {
          event.stopPropagation()
          onExpand('')
          toggle.current?.focus()
        }
      }}
    >
      {mainLink}
      <button type="button" className="nav-expand" ref={toggle} aria-label={label + ' links'}
        aria-controls={id} aria-expanded={expanded} onClick={() => onExpand(expanded ? '' : to)} />
      <div className="section-nav" id={id} hidden={!expanded}>
        {links.map(([href, text]) => (
          <Link key={href} to={href} onClick={onNavigate}>{text}</Link>
        ))}
      </div>
    </div>
  )
}
