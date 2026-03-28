import { SignJWT, jwtVerify, type JWTPayload } from 'jose'
import { config } from '../config'
import type { UserRole } from '../db/types'

type TokenType = 'access' | 'refresh'

export interface AppJWTPayload extends JWTPayload {
    sub: string
    role: UserRole
    type: TokenType
}

const encoder = new TextEncoder()

function secretForType(type: TokenType): Uint8Array {
    const raw = type === 'access'
        ? config.jwt.accessSecret
        : config.jwt.refreshSecret
    return encoder.encode(raw)
}

export async function signToken(userId: string, role: UserRole, type: TokenType): Promise<string> {
    const expirySeconds = type === 'access'
        ? config.jwt.accessExpirySeconds
        : config.jwt.refreshExpirySeconds

    return new SignJWT({ role, type })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(userId)
        .setIssuedAt()
        .setExpirationTime(`${expirySeconds}s`)
        .sign(secretForType(type))
}

export async function verifyToken(token: string, type: TokenType): Promise<AppJWTPayload> {
    const { payload } = await jwtVerify(token, secretForType(type))

    if (payload['type'] !== type) {
        throw new Error('Token type mismatch')
    }

    if (typeof payload.sub !== 'string') {
        throw new Error('Invalid token subject')
    }

    if (typeof payload['role'] !== 'string') {
        throw new Error('Invalid token role')
    }

    return payload as AppJWTPayload
}
