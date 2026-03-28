import type { Response } from 'express'
import { config, isProduction } from '../config'

const REFRESH_COOKIE_NAME = 'refresh_token'

export function setRefreshTokenCookie(res: Response, token: string): void {
    res.cookie(REFRESH_COOKIE_NAME, token, {
        httpOnly: true,
        secure: isProduction,
        sameSite: 'strict',
        maxAge: config.jwt.refreshExpirySeconds * 1000,
        path: '/',
    })
}

export function clearRefreshTokenCookie(res: Response): void {
    res.clearCookie(REFRESH_COOKIE_NAME, {
        httpOnly: true,
        secure: isProduction,
        sameSite: 'strict',
        path: '/',
    })
}

export function readRefreshTokenCookie(cookies: Record<string, string>): string | undefined {
    return cookies[REFRESH_COOKIE_NAME]
}
