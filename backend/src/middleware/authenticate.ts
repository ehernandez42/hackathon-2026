import type { Request, Response, NextFunction } from 'express'
import { errors as joseErrors } from 'jose'
import { verifyToken } from '../auth/jwt'
import type { UserRole } from '../db/types'
import { getUserWithRoles } from '../auth/roles'

declare global {
    namespace Express {
        interface Request {
            userId: string
            userRoles: UserRole[]
        }
    }
}

export async function authenticate(
    req: Request,
    res: Response,
    next: NextFunction,
): Promise<void> {
    const authHeader = req.headers.authorization

    if (!authHeader?.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Missing or invalid Authorization header' })
        return
    }

    const token = authHeader.slice('Bearer '.length)

    try {
        const payload = await verifyToken(token, 'access')
        const user = await getUserWithRoles(payload.sub)

        if (!user) {
            res.status(401).json({ error: 'Invalid or expired token' })
            return
        }

        req.userId = user.id
        req.userRoles = user.roles
        next()
    } catch (err) {
        if (
            err instanceof joseErrors.JWTExpired ||
            err instanceof joseErrors.JWTInvalid ||
            err instanceof joseErrors.JWSInvalid ||
            err instanceof joseErrors.JWSSignatureVerificationFailed
        ) {
            res.status(401).json({ error: 'Invalid or expired token' })
            return
        }
        next(err)
    }
}
