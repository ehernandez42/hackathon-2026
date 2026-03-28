import type { Request, Response, NextFunction } from 'express'
import type { UserRole } from '../db/types'

export function requireRole(...roles: UserRole[]) {
    return (req: Request, res: Response, next: NextFunction): void => {
        if (!roles.includes(req.userRole)) {
            res.status(403).json({ error: 'Forbidden' })
            return
        }
        next()
    }
}
