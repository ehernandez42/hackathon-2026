import { sql, type Transaction } from 'kysely'
import { appDb } from '../db/index'
import type { Database, User, UserRole } from '../db/types'

type DbExecutor = typeof appDb | Transaction<Database>

export interface UserWithRoles {
    id: string
    email: string
    name: string
    created_at: Date
    roles: UserRole[]
}

export async function getRolesForUser(
    userId: string,
    db: DbExecutor = appDb,
): Promise<UserRole[]> {
    const rows = await db
        .selectFrom('user_roles')
        .innerJoin('roles', 'roles.id', 'user_roles.role_id')
        .select('roles.name')
        .where('user_roles.user_id', '=', userId)
        .orderBy(sql<number>`case
            when roles.name = 'buyer' then 0
            when roles.name = 'seller' then 1
            when roles.name = 'admin' then 2
            else 3
        end`)
        .execute()

    return rows.map((row) => row.name)
}

export async function getUserWithRoles(
    userId: string,
    db: DbExecutor = appDb,
): Promise<UserWithRoles | null> {
    const user = await db
        .selectFrom('users')
        .select(['id', 'email', 'name', 'created_at'])
        .where('id', '=', userId)
        .executeTakeFirst()

    if (!user) {
        return null
    }

    return {
        ...user,
        roles: await getRolesForUser(user.id, db),
    }
}

export async function getUserAuthRecordByEmail(
    email: string,
    db: DbExecutor = appDb,
): Promise<(Pick<User, 'id' | 'email' | 'name' | 'password_hash' | 'created_at'> & { roles: UserRole[] }) | null> {
    const user = await db
        .selectFrom('users')
        .select(['id', 'email', 'name', 'password_hash', 'created_at'])
        .where('email', '=', email)
        .executeTakeFirst()

    if (!user) {
        return null
    }

    return {
        ...user,
        roles: await getRolesForUser(user.id, db),
    }
}

export async function assignRolesToUser(
    userId: string,
    roles: UserRole[],
    db: DbExecutor = appDb,
): Promise<void> {
    const uniqueRoles = [...new Set(roles)]

    if (uniqueRoles.length === 0) {
        return
    }

    const roleRows = await db
        .selectFrom('roles')
        .select(['id', 'name'])
        .where('name', 'in', uniqueRoles)
        .execute()

    if (roleRows.length !== uniqueRoles.length) {
        throw new Error('One or more roles are not seeded')
    }

    await db
        .insertInto('user_roles')
        .values(roleRows.map((role) => ({
            user_id: userId,
            role_id: role.id,
        })))
        .onConflict((oc) => oc.columns(['user_id', 'role_id']).doNothing())
        .execute()
}

export function hasRole(userRoles: readonly UserRole[], role: UserRole): boolean {
    return userRoles.includes(role)
}

export function hasAnyRole(userRoles: readonly UserRole[], roles: readonly UserRole[]): boolean {
    return roles.some((role) => userRoles.includes(role))
}
