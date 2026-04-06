import type { UserRole } from '../types'

export function isSellerRole(role: UserRole | null | undefined): boolean {
  return role === 'seller' || role === 'auctioneer' || role === 'admin'
}
