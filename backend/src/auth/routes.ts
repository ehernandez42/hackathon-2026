import { Router } from 'express'
import { errors as joseErrors } from 'jose'
import { validate } from '../middleware/validate'
import {
    loginRateLimit,
    registerRateLimit,
    forgotPasswordRateLimit,
    resetPasswordRateLimit,
} from '../middleware/rateLimits'
import {
    RegisterSchema,
    LoginSchema,
    ForgotPasswordSchema,
    ResetPasswordSchema,
} from './schemas'
import {
    registerUser,
    loginUser,
    refreshAccessToken,
    getAuthenticatedUser,
    hydrateAuthSession,
    requestPasswordReset,
    resetPassword,
    InvalidCredentialsError,
    InvalidResetTokenError,
    UserNotFoundError,
} from './service'
import { setRefreshTokenCookie, clearRefreshTokenCookie, readRefreshTokenCookie } from './cookies'
import { verifyToken } from './jwt'
import type { RegisterInput, LoginInput, ForgotPasswordInput, ResetPasswordInput } from './schemas'
import type { Request, Response } from 'express'

const router = Router()

router.post(
    '/register',
    registerRateLimit,
    validate(RegisterSchema),
    async (req: Request, res: Response): Promise<void> => {
        await registerUser(req.body as RegisterInput)
        res.status(201).json({ message: 'If that email is available, your account has been created.' })
    },
)

router.post(
    '/login',
    loginRateLimit,
    validate(LoginSchema),
    async (req: Request, res: Response): Promise<void> => {
        try {
            const { user, tokens } = await loginUser(req.body as LoginInput)
            setRefreshTokenCookie(res, tokens.refreshToken)
            res.json({ accessToken: tokens.accessToken, user })
        } catch (err) {
            if (err instanceof InvalidCredentialsError) {
                res.status(401).json({ error: 'Invalid email or password' })
                return
            }
            throw err
        }
    },
)

router.post('/refresh', async (req: Request, res: Response): Promise<void> => {
    const refreshToken = readRefreshTokenCookie(req.cookies as Record<string, string>)

    if (!refreshToken) {
        res.status(401).json({ error: 'No refresh token provided' })
        return
    }

    try {
        const { accessToken, refreshToken: newRefreshToken } = await refreshAccessToken(refreshToken)
        setRefreshTokenCookie(res, newRefreshToken)
        res.json({ accessToken })
    } catch (err) {
        if (
            err instanceof joseErrors.JWTExpired ||
            err instanceof joseErrors.JWTInvalid ||
            err instanceof joseErrors.JWSInvalid ||
            err instanceof joseErrors.JWSSignatureVerificationFailed
        ) {
            clearRefreshTokenCookie(res)
            res.status(401).json({ error: 'Invalid or expired refresh token' })
            return
        }
        if (err instanceof UserNotFoundError) {
            clearRefreshTokenCookie(res)
            res.status(401).json({ error: 'Invalid or expired refresh token' })
            return
        }
        throw err
    }
})

router.post('/logout', (_req: Request, res: Response): void => {
    clearRefreshTokenCookie(res)
    res.json({ message: 'Logged out successfully' })
})

router.get('/me', async (req: Request, res: Response): Promise<void> => {
    const authHeader = req.headers.authorization
    const refreshToken = readRefreshTokenCookie(req.cookies as Record<string, string>)

    if (!authHeader?.startsWith('Bearer ') && !refreshToken) {
        res.status(401).json({ error: 'No active session' })
        return
    }

    try {
        if (authHeader?.startsWith('Bearer ')) {
            const payload = await verifyToken(authHeader.slice('Bearer '.length), 'access')
            const user = await getAuthenticatedUser(payload.sub)
            res.json({
                accessToken: authHeader.slice('Bearer '.length),
                user,
            })
            return
        }

        if (refreshToken) {
            const session = await hydrateAuthSession(refreshToken)
            setRefreshTokenCookie(res, session.refreshToken)
            res.json({ accessToken: session.accessToken, user: session.user })
            return
        }
    } catch (err) {
        if (
            err instanceof joseErrors.JWTExpired ||
            err instanceof joseErrors.JWTInvalid ||
            err instanceof joseErrors.JWSInvalid ||
            err instanceof joseErrors.JWSSignatureVerificationFailed
        ) {
            clearRefreshTokenCookie(res)
            res.status(401).json({ error: 'Invalid or expired session' })
            return
        }
        if (err instanceof UserNotFoundError) {
            clearRefreshTokenCookie(res)
            res.status(401).json({ error: 'User not found' })
            return
        }
        throw err
    }
})

router.post(
    '/forgot-password',
    forgotPasswordRateLimit,
    validate(ForgotPasswordSchema),
    async (req: Request, res: Response): Promise<void> => {
        await requestPasswordReset(req.body as ForgotPasswordInput)
        res.json({ message: 'If that email is registered, you will receive a reset link.' })
    },
)

router.post(
    '/reset-password',
    resetPasswordRateLimit,
    validate(ResetPasswordSchema),
    async (req: Request, res: Response): Promise<void> => {
        try {
            await resetPassword(req.body as ResetPasswordInput)
            res.json({ message: 'Password has been reset. Please log in.' })
        } catch (err) {
            if (err instanceof InvalidResetTokenError) {
                res.status(400).json({ error: 'Invalid or expired reset link' })
                return
            }
            throw err
        }
    },
)

export { router as authRouter }
