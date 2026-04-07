import { SignJWT, jwtVerify, type JWTPayload } from 'jose'
import { config } from '../config'

type TokenType = 'access' | 'refresh'

export interface AppJWTPayload extends JWTPayload {
    sub: string
    type: TokenType
}

const encoder = new TextEncoder()

function secretForType(type: TokenType): Uint8Array {
    const raw = type === 'access'
        ? config.jwt.accessSecret
        : config.jwt.refreshSecret
    return encoder.encode(raw)
}

export async function signToken(userId: string, type: TokenType): Promise<string> {
    const expirySeconds = type === 'access'
        ? config.jwt.accessExpirySeconds
        : config.jwt.refreshExpirySeconds

    return new SignJWT({ type })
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

    return payload as AppJWTPayload
}
