import argon2 from 'argon2'

// Argon2id with OWASP-recommended parameters:
// memory: 47 MiB, iterations: 1, parallelism: 1
const ARGON2_OPTIONS: argon2.Options = {
    type: argon2.argon2id,
    memoryCost: 48 * 1024, // 48 MiB in KiB
    timeCost: 2,
    parallelism: 1,
}

// A dummy hash used for constant-time protection when a user is not found.
// Pre-computed so we do not pay the full hash cost on every dummy verify.
const DUMMY_HASH =
    '$argon2id$v=19$m=49152,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'

export async function hashPassword(password: string): Promise<string> {
    return argon2.hash(password, ARGON2_OPTIONS)
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
    try {
        return await argon2.verify(hash, password)
    } catch {
        return false
    }
}

/**
 * Performs a dummy Argon2id verify against a static hash to prevent
 * timing-based user enumeration when no account is found for a given email.
 */
export async function dummyVerify(): Promise<void> {
    await argon2.verify(DUMMY_HASH, 'dummy-password').catch(() => undefined)
}
