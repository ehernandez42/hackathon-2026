import {
    ColumnType,
    Generated,
    Selectable,
} from 'kysely'

export type UserRole = 'buyer' | 'seller' | 'admin'
export type RoomStatus = 'waiting' | 'active' | 'closed'
export type BidSource = 'button' | 'typed' | 'voice'
export type SellerApplicationStatus = 'pending' | 'approved' | 'rejected'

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

export interface SellerApplicationsTable {
    id: Generated<string>
    user_id: string
    full_name: string
    date_of_birth: string
    address_line1: string
    address_line2: ColumnType<string | null, string | null | undefined, string | null>
    city: string
    state: string
    postal_code: string
    country: string
    phone: string
    attested_name: string
    accepted_terms: ColumnType<boolean, boolean | undefined, boolean>
    status: ColumnType<SellerApplicationStatus, SellerApplicationStatus | undefined, SellerApplicationStatus>
    rejection_reason: ColumnType<string | null, string | null | undefined, string | null>
    submitted_at: ColumnType<Date, string | undefined, Date | string>
    updated_at: ColumnType<Date, string | undefined, Date | string>
    reviewed_at: ColumnType<Date | null, Date | string | null | undefined, Date | string | null>
    reviewed_by_user_id: ColumnType<string | null, string | null | undefined, string | null>
    attested_at: ColumnType<Date, string | undefined, Date | string>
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
    seller_applications: SellerApplicationsTable
    rooms: RoomsTable
    participants: ParticipantsTable
    bids: BidsTable
}

export type User = Selectable<UsersTable>
export type PasswordResetToken = Selectable<PasswordResetTokensTable>
export type SellerApplication = Selectable<SellerApplicationsTable>
export type Room = Selectable<RoomsTable>
export type Participant = Selectable<ParticipantsTable>
export type Bid = Selectable<BidsTable>
