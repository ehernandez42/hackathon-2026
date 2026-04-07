import { NavLink, Outlet } from 'react-router-dom'
import { WorkspaceToggle } from '../components/WorkspaceToggle'
import { useAuth } from '../context/useAuth'
import './SellerPages.css'

export function SellerLayout() {
  const { user, logout } = useAuth()

  return (
    <div className="seller-shell">
      <header className="seller-shell__header">
        <div className="seller-shell__brand-block">
          <div className="seller-shell__logo" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect width="32" height="32" rx="8" fill="var(--accent)" />
              <path d="M8 22l3-7 5 5 3-4 5 6H8z" fill="white" opacity="0.9" />
            </svg>
          </div>
          <div className="seller-shell__brand-copy">
            <span className="seller-shell__brand">Auction Room</span>
            <span className="seller-shell__role">Seller view</span>
          </div>
        </div>

        <nav className="seller-shell__nav" aria-label="Seller navigation">
          <NavLink
            to="/seller/dashboard"
            className={({ isActive }) =>
              `seller-shell__nav-link${isActive ? ' seller-shell__nav-link--active' : ''}`
            }
          >
            Dashboard
          </NavLink>
          <NavLink
            to="/lobby"
            className={({ isActive }) =>
              `seller-shell__nav-link${isActive ? ' seller-shell__nav-link--active' : ''}`
            }
          >
            Lobby
          </NavLink>
        </nav>

        <div className="seller-shell__account">
          <WorkspaceToggle user={user} activeWorkspace="seller" />
          <span className="seller-shell__username">{user?.name}</span>
          <button type="button" className="seller-shell__logout" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      <Outlet />
    </div>
  )
}
