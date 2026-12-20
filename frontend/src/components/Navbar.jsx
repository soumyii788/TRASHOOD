import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import logoIcon from '../assets/trashhood-icon.png'
import './Navbar.css'

const CUSTOMER_NAV_ITEMS = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/waste-intel', label: 'WasteIntel AI' },
  { to: '/catalog', label: 'Catalog' },
  { to: '/cart', label: 'Cart' },
  { to: '/pickups', label: 'My Pickups' },
  { to: '/analytics', label: 'Analytics' },
  { to: '/wallet', label: 'Wallet' },
  { to: '/prices', label: 'Price List' },
  { to: '/profile', label: 'Profile' },
]

const COLLECTOR_NAV_ITEMS = [
  { to: '/collector', label: 'Collector Portal', end: true },
  { to: '/wallet', label: 'Wallet' },
  { to: '/prices', label: 'Price List' },
]

export default function Navbar({ role = 'CUSTOMER' }) {
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const supportsPopover =
    typeof HTMLElement !== 'undefined' && Object.hasOwn(HTMLElement.prototype, 'popover')
  const isGuest = localStorage.getItem('guest_mode') === 'true'
  const isCollector = role === 'COLLECTOR'
  const navItems = isCollector ? COLLECTOR_NAV_ITEMS : CUSTOMER_NAV_ITEMS
  const homePath = isCollector ? '/collector' : '/'

  const closeMenu = () => {
    if (supportsPopover && menuRef.current?.matches(':popover-open')) {
      menuRef.current.hidePopover()
    }
    setMenuOpen(false)
  }

  const toggleMenu = () => {
    if (supportsPopover && menuRef.current) {
      menuRef.current.togglePopover()
      return
    }
    setMenuOpen((o) => !o)
  }

  const logout = () => {
    closeMenu()
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    localStorage.removeItem('guest_mode')
    localStorage.removeItem('user_role')
    navigate('/login')
  }

  useEffect(() => {
    const el = menuRef.current
    if (!el || !supportsPopover) return
    const onToggle = (e) => setMenuOpen(e.newState === 'open')
    el.addEventListener('toggle', onToggle)
    return () => el.removeEventListener('toggle', onToggle)
  }, [supportsPopover])

  useEffect(() => {
    if (supportsPopover || !menuOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [supportsPopover, menuOpen])

  return (
    <header className="navbar-header">
      <div className="navbar">
        <Link to={homePath} className="navbar-brand" onClick={closeMenu}>
          <img src={logoIcon} alt="" className="navbar-logo" />
          <span>trash<span className="brand-hood">hood</span></span>
        </Link>

        <div className="navbar-actions">
          {isCollector && <span className="guest-pill">Collector</span>}
          {!isCollector && isGuest && <span className="guest-pill">Guest</span>}
          <button type="button" className="logout-btn" onClick={logout}>
            {isGuest ? 'Sign In' : 'Logout'}
          </button>

          <nav className="navbar-nav" aria-label="Primary">
            <button
              type="button"
              className="hamburger"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="primary-nav-menu"
              onClick={toggleMenu}
            >
              <span aria-hidden="true" />
              <span aria-hidden="true" />
              <span aria-hidden="true" />
            </button>

            <div
              id="primary-nav-menu"
              ref={menuRef}
              className={`nav-drawer${!supportsPopover && menuOpen ? ' is-open' : ''}`}
              {...(supportsPopover ? { popover: 'auto' } : { hidden: !menuOpen })}
            >
              <ul className="nav-drawer-list">
                {navItems.map((item) => (
                  <li key={item.to}>
                    <NavLink to={item.to} end={item.end} onClick={closeMenu}>
                      {item.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
              <div className="nav-drawer-footer">
                <button type="button" className="logout-btn drawer-logout" onClick={logout}>
                  {isGuest ? 'Sign In' : 'Logout'}
                </button>
              </div>
            </div>
          </nav>
        </div>
      </div>
    </header>
  )
}
