import { useNavigate } from 'react-router-dom'
import type { AuthUser } from '../types'
import { hasRole, isSellerCapable } from '../utils/roles'
import './WorkspaceToggle.css'

interface WorkspaceToggleProps {
  user: AuthUser | null
  activeWorkspace: 'buyer' | 'seller'
}

export function WorkspaceToggle({ user, activeWorkspace }: WorkspaceToggleProps) {
  const navigate = useNavigate()

  const canSwitchWorkspaces = hasRole(user, 'buyer') && isSellerCapable(user)
  if (!canSwitchWorkspaces) return null

  return (
    <div className="workspace-toggle" role="tablist" aria-label="Workspace switcher">
      <button
        type="button"
        role="tab"
        aria-selected={activeWorkspace === 'buyer'}
        className={`workspace-toggle__button${activeWorkspace === 'buyer' ? ' workspace-toggle__button--active' : ''}`}
        onClick={() => navigate('/lobby')}
      >
        Buyer
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={activeWorkspace === 'seller'}
        className={`workspace-toggle__button${activeWorkspace === 'seller' ? ' workspace-toggle__button--active' : ''}`}
        onClick={() => navigate('/seller/dashboard')}
      >
        Seller
      </button>
    </div>
  )
}
