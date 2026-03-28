import {
    ColumnType,
    Generated,
    Selectable,
} from 'kysely'

export type UserRole = 'user' | 'auctioneer' | 'admin'

export interface UsersTable {
    id: Generated<string>
    email: ColumnType<string>
    password_hash: ColumnType<string>
    name: ColumnType<string>
    role: ColumnType<UserRole, UserRole | undefined, UserRole>
    created_at: ColumnType<Date, string | undefined, never>
}

export interface PasswordResetTokensTable {
    id: Generated<string>
    user_id: string
    token_hash: string
    expires_at: ColumnType<Date, Date | string, Date | string>
    used_at: ColumnType<Date | null, Date | string | undefined, Date | string | null>
    created_at: ColumnType<Date, string | undefined, never>
}

export interface Database {
    users: UsersTable
    password_reset_tokens: PasswordResetTokensTable
}

export type User = Selectable<UsersTable>
export type PasswordResetToken = Selectable<PasswordResetTokensTable>
