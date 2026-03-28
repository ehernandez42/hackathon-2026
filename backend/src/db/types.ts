import {
    ColumnType,
    Generated,
    Selectable
} from 'kysely'


export interface UsersTable {
    id: Generated<string>
    email: ColumnType<string>
    password_hash: ColumnType<string>
    name: ColumnType<string>
    created_at: ColumnType<Date, string | undefined, never>
}

export interface Database {
    users: UsersTable
}

export type User = Selectable<UsersTable>