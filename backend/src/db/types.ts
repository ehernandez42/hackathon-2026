import {
    ColumnType,
    Generated,
    Selectable,
} from 'kysely'

export type UserRole = 'user' | 'auctioneer' | 'admin'
export type RoomStatus = 'waiting' | 'active' | 'closed'
export type BidSource = 'button' | 'typed' | 'voice'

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

export interface RoomsTable {
    id: Generated<string>
    status: ColumnType<RoomStatus, RoomStatus | undefined, RoomStatus>
    first_bid_at: ColumnType<Date | null, Date | string | undefined, Date | string | null>
    created_at: ColumnType<Date, string | undefined, never>
    closed_at: ColumnType<Date | null, Date | string | undefined, Date | string | null>
    winner_participant_id: ColumnType<string | null, string | undefined, string | null>
    winning_bid_id: ColumnType<string | null, string | undefined, string | null>
}

export interface ParticipantsTable {
    id: Generated<string>
    room_id: string
    user_id: string
    screen_name: string
    paddle_number: number
    joined_at: ColumnType<Date, string | undefined, never>
    is_active: ColumnType<boolean, boolean | undefined, boolean>
}

export interface BidsTable {
    id: Generated<string>
    room_id: string
    participant_id: string
    amount: ColumnType<string, string, string>
    source: ColumnType<BidSource, BidSource, BidSource>
    created_at: ColumnType<Date, string | undefined, never>
    is_valid: ColumnType<boolean, boolean | undefined, boolean>
}

export interface Database {
    users: UsersTable
    password_reset_tokens: PasswordResetTokensTable
    rooms: RoomsTable
    participants: ParticipantsTable
    bids: BidsTable
}

export type User = Selectable<UsersTable>
export type PasswordResetToken = Selectable<PasswordResetTokensTable>
export type Room = Selectable<RoomsTable>
export type Participant = Selectable<ParticipantsTable>
export type Bid = Selectable<BidsTable>
