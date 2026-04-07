import type { UserRole } from '../types'

type RoleUser = { role?: UserRole; roles?: UserRole[] } | null | undefined

export function hasRole(user: RoleUser, role: UserRole): boolean {
  return user?.role === role || !!user?.roles?.includes(role)
}

export function isSellerCapable(user: RoleUser): boolean {
  return hasRole(user, 'seller') || hasRole(user, 'admin')
}
