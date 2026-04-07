import type { UserRole } from '../db/types'

const rolePriority: UserRole[] = ['admin', 'seller', 'buyer']

export function getPrimaryRole(roles: readonly UserRole[]): UserRole {
    for (const role of rolePriority) {
        if (roles.includes(role)) {
            return role
        }
    }

    return 'buyer'
}
