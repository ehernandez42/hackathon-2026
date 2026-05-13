import {
    ColumnType,
    Generated,
    Selectable,
} from 'kysely'

export type UserRole = 'buyer' | 'seller' | 'admin'
export type RoomStatus = 'waiting' | 'active' | 'closed'
export type BidSource = 'button' | 'typed' | 'voice'
export type BidStatus = 'valid' | 'outbid' | 'rejected'
export type SellerApplicationStatus = 'pending' | 'approved' | 'rejected'
export type CardLotStatus = 'draft' | 'queued' | 'sold' | 'unsold'

export interface UsersTable {
    id: Generated<string>
    email: ColumnType<string>
    password_hash: ColumnType<string>
    name: ColumnType<string>
    created_at: ColumnType<Date, string | undefined, never>
}

export interface RolesTable {
    id: Generated<string>
    name: ColumnType<UserRole>
    created_at: ColumnType<Date, string | undefined, never>
}

export interface UserRolesTable {
    user_id: string
    role_id: string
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
    seller_user_id: string
    status: ColumnType<RoomStatus, RoomStatus | undefined, RoomStatus>
    state_version: ColumnType<number, number | undefined, number>
    title: ColumnType<string, string | undefined, string>
    description: ColumnType<string, string | undefined, string>
    starting_price_cents: ColumnType<number, number | undefined, number>
    current_price_cents: ColumnType<number, number | undefined, number>
    reserve_price_cents: ColumnType<number | null, number | null | undefined, number | null>
    bid_count: ColumnType<number, number | undefined, number>
    end_time: ColumnType<Date | null, Date | string | null | undefined, Date | string | null>
    updated_at: ColumnType<Date, Date | string | undefined, Date | string>
    last_bid_at: ColumnType<Date | null, Date | string | undefined, Date | string | null>
    next_transcript_sequence: ColumnType<number, number | undefined, number>
    first_bid_at: ColumnType<Date | null, Date | string | undefined, Date | string | null>
    created_at: ColumnType<Date, string | undefined, never>
    closed_at: ColumnType<Date | null, Date | string | undefined, Date | string | null>
    winner_participant_id: ColumnType<string | null, string | undefined, string | null>
    winning_bid_id: ColumnType<string | null, string | undefined, string | null>
}

export interface CardLotsTable {
    id: Generated<string>
    room_id: string
    title: string
    player_name: string
    card_set: string
    year: ColumnType<number | null, number | null | undefined, number | null>
    card_number: ColumnType<string | null, string | null | undefined, string | null>
    grader: ColumnType<string | null, string | null | undefined, string | null>
    grade: ColumnType<string | null, string | null | undefined, string | null>
    notes: ColumnType<string | null, string | null | undefined, string | null>
    reserve_price_cents: ColumnType<number | null, number | null | undefined, number | null>
    status: ColumnType<CardLotStatus, CardLotStatus | undefined, CardLotStatus>
    created_at: ColumnType<Date, string | undefined, never>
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
    amount_cents: ColumnType<number, number | undefined, number>
    source: ColumnType<BidSource, BidSource, BidSource>
    created_at: ColumnType<Date, string | undefined, never>
    is_valid: ColumnType<boolean, boolean | undefined, boolean>
    status: ColumnType<BidStatus, BidStatus | undefined, BidStatus>
}

export interface AuctionTranscriptEntriesTable {
    id: Generated<string>
    room_id: string
    entry_type: string
    content: string
    audio_url: ColumnType<string | null, string | null | undefined, string | null>
    sequence_number: number
    metadata: ColumnType<Record<string, unknown>, Record<string, unknown> | undefined, Record<string, unknown>>
    created_at: ColumnType<Date, string | undefined, never>
}

export interface Database {
    users: UsersTable
    roles: RolesTable
    user_roles: UserRolesTable
    password_reset_tokens: PasswordResetTokensTable
    seller_applications: SellerApplicationsTable
    rooms: RoomsTable
    card_lots: CardLotsTable
    participants: ParticipantsTable
    bids: BidsTable
    auction_transcript_entries: AuctionTranscriptEntriesTable
}

export type User = Selectable<UsersTable>
export type PasswordResetToken = Selectable<PasswordResetTokensTable>
export type SellerApplication = Selectable<SellerApplicationsTable>
export type Room = Selectable<RoomsTable>
export type CardLot = Selectable<CardLotsTable>
export type Participant = Selectable<ParticipantsTable>
export type Bid = Selectable<BidsTable>
export type AuctionTranscriptEntry = Selectable<AuctionTranscriptEntriesTable>
