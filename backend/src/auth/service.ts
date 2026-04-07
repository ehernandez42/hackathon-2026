import { appDb } from '../db/index'
import { hashPassword, verifyPassword, dummyVerify } from './password'
import { signToken } from './jwt'
import { generateResetToken, hashResetToken } from './resetToken'
import { sendPasswordResetEmail } from './email'
import { getSellerApplicationSummaryForUser } from '../seller-applications/service'
import { assignRolesToUser, getUserAuthRecordByEmail, getUserWithRoles } from './roles'
import { getPrimaryRole } from './userRole'
import type { RegisterInput, LoginInput, ForgotPasswordInput, ResetPasswordInput } from './schemas'
import type { UserRole } from '../db/types'
import type { SellerApplicationSummary } from '../seller-applications/service'

export interface AuthTokens {
    accessToken: string
    refreshToken: string
}

export interface AuthSession {
    accessToken: string
    refreshToken: string
    user: SafeUser
}

export interface SafeUser {
    id: string
    email: string
    name: string
    role: UserRole
    roles: UserRole[]
    created_at: Date
    seller_application: SellerApplicationSummary | null
}

async function toSafeUser(
    user: { id: string; email: string; name: string; created_at: Date; roles: UserRole[] },
): Promise<SafeUser> {
    const sellerApplication = await getSellerApplicationSummaryForUser(user.id)

    return {
        id: user.id,
        email: user.email,
        name: user.name,
        role: getPrimaryRole(user.roles),
        roles: user.roles,
        created_at: user.created_at,
        seller_application: sellerApplication,
    }
}

export async function registerUser(input: RegisterInput): Promise<void> {
    const email = input.email.toLowerCase().trim()
    const passwordHash = await hashPassword(input.password)

    await appDb.transaction().execute(async (trx) => {
        const user = await trx
            .insertInto('users')
            .values({
                email,
                name: input.name.trim(),
                password_hash: passwordHash,
            })
            .onConflict((oc) => oc.column('email').doNothing())
            .returning(['id'])
            .executeTakeFirst()

        if (user) {
            await assignRolesToUser(user.id, ['buyer'], trx)
        }
    })
}

export async function loginUser(input: LoginInput): Promise<{ user: SafeUser; tokens: AuthTokens }> {
    const email = input.email.toLowerCase().trim()

    const user = await getUserAuthRecordByEmail(email)

    if (!user) {
        await dummyVerify()
        throw new InvalidCredentialsError()
    }

    const passwordValid = await verifyPassword(user.password_hash, input.password)
    if (!passwordValid) {
        throw new InvalidCredentialsError()
    }

    const [accessToken, refreshToken] = await Promise.all([
        signToken(user.id, 'access'),
        signToken(user.id, 'refresh'),
    ])

    return {
        user: await toSafeUser(user),
        tokens: { accessToken, refreshToken },
    }
}

export async function refreshAccessToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    const session = await hydrateAuthSession(refreshToken)
    return {
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
    }
}

export async function hydrateAuthSession(refreshToken: string): Promise<AuthSession> {
    const { verifyToken } = await import('./jwt')
    const payload = await verifyToken(refreshToken, 'refresh')
    const user = await getUserWithRoles(payload.sub)

    if (!user) {
        throw new UserNotFoundError()
    }

    const [newAccessToken, newRefreshToken] = await Promise.all([
        signToken(user.id, 'access'),
        signToken(user.id, 'refresh'),
    ])

    return {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        user: await toSafeUser(user),
    }
}

export async function getAuthenticatedUser(userId: string): Promise<SafeUser> {
    const user = await getUserWithRoles(userId)

    if (!user) {
        throw new UserNotFoundError()
    }

    return toSafeUser(user)
}

export async function requestPasswordReset(input: ForgotPasswordInput): Promise<void> {
    const email = input.email.toLowerCase().trim()

    const user = await appDb
        .selectFrom('users')
        .select(['id', 'email'])
        .where('email', '=', email)
        .executeTakeFirst()

    if (!user) {
        // Always return without revealing whether the email exists
        return
    }

    const { rawToken, tokenHash } = generateResetToken()
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000) // 1 hour

    await appDb
        .insertInto('password_reset_tokens')
        .values({
            user_id: user.id,
            token_hash: tokenHash,
            expires_at: expiresAt,
        })
        .execute()

    await sendPasswordResetEmail(user.email, rawToken)
}

export async function resetPassword(input: ResetPasswordInput): Promise<void> {
    const email = input.email.toLowerCase().trim()
    const tokenHash = hashResetToken(input.token)

    const resetRecord = await appDb
        .selectFrom('password_reset_tokens')
        .selectAll()
        .where('token_hash', '=', tokenHash)
        .where('used_at', 'is', null)
        .where('expires_at', '>', new Date())
        .executeTakeFirst()

    if (!resetRecord) {
        throw new InvalidResetTokenError()
    }

    const user = await appDb
        .selectFrom('users')
        .select(['id'])
        .where('email', '=', email)
        .executeTakeFirst()

    if (!user || user.id !== resetRecord.user_id) {
        throw new InvalidResetTokenError()
    }

    const newPasswordHash = await hashPassword(input.new_password)
    const now = new Date()

    await appDb.transaction().execute(async (trx) => {
        await trx
            .updateTable('users')
            .set({ password_hash: newPasswordHash })
            .where('id', '=', user.id)
            .execute()

        // Mark this token as used and invalidate all others for the user
        await trx
            .updateTable('password_reset_tokens')
            .set({ used_at: now })
            .where('user_id', '=', user.id)
            .where('used_at', 'is', null)
            .execute()
    })
}

export class InvalidCredentialsError extends Error {
    constructor() {
        super('Invalid email or password')
        this.name = 'InvalidCredentialsError'
    }
}

export class UserNotFoundError extends Error {
    constructor() {
        super('User not found')
        this.name = 'UserNotFoundError'
    }
}

export class InvalidResetTokenError extends Error {
    constructor() {
        super('Invalid or expired reset link')
        this.name = 'InvalidResetTokenError'
    }
}
