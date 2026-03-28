import { createHash, randomBytes } from 'node:crypto'

export function generateResetToken(): { rawToken: string; tokenHash: string } {
    const rawToken = randomBytes(32).toString('hex')
    const tokenHash = hashResetToken(rawToken)
    return { rawToken, tokenHash }
}

export function hashResetToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex')
}
