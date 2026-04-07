import type { Request, Response, NextFunction } from 'express'
import type { UserRole } from '../db/types'
import { hasAnyRole } from '../auth/roles'

export function requireRole(...roles: UserRole[]) {
    return (req: Request, res: Response, next: NextFunction): void => {
        if (!hasAnyRole(req.userRoles, roles)) {
            res.status(403).json({ error: 'Forbidden' })
            return
        }
        next()
    }
}
