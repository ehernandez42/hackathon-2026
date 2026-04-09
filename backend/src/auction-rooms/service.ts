import { sql } from 'kysely'
import { appDb } from '../db/index'
import type {
    Room,
    CardLot,
    Participant,
    Bid,
    RoomStatus,
    BidSource,
    UserRole,
} from '../db/types'
import {
    activateRoom as activateRoomRecord,
    closeRoom as closeAuctionRoom,
    getLeadingBidId,
    placeBid as placeAuctionBid,
} from '../services/biddingService'
import { decimalStringToCents } from '../services/currency'
import { hasRole } from '../auth/roles'
import type { AddCardLotInput, CreateRoomInput } from './schemas'

export class RoomNotFoundError extends Error {
    constructor() {
        super('Room not found')
        this.name = 'RoomNotFoundError'
    }
}

export class RoomNotActiveError extends Error {
    constructor() {
        super('Room is not active')
        this.name = 'RoomNotActiveError'
    }
}

export class AlreadyJoinedError extends Error {
    constructor() {
        super('User has already joined this room')
        this.name = 'AlreadyJoinedError'
    }
}

export class NotAParticipantError extends Error {
    constructor() {
        super('User is not a participant in this room')
        this.name = 'NotAParticipantError'
    }
}

export class BidTooLowError extends Error {
    constructor() {
        super('Bid amount must exceed the current highest bid')
        this.name = 'BidTooLowError'
    }
}

export class AuctionExpiredError extends Error {
    constructor() {
        super('Auction has expired')
        this.name = 'AuctionExpiredError'
    }
}

export class AlreadyHighestBidderError extends Error {
    constructor() {
        super('You are already the highest bidder')
        this.name = 'AlreadyHighestBidderError'
    }
}

export class BidRateLimitedError extends Error {
    constructor() {
        super('You are bidding too quickly')
        this.name = 'BidRateLimitedError'
    }
}

export class RoomAccessDeniedError extends Error {
    constructor() {
        super('Forbidden')
        this.name = 'RoomAccessDeniedError'
    }
}

export class InvalidRoomStateError extends Error {
    constructor(message: string) {
        super(message)
        this.name = 'InvalidRoomStateError'
    }
}

export class RoomClosedError extends Error {
    constructor() {
        super('Room is closed')
        this.name = 'RoomClosedError'
    }
}

export class RoomLotsRequiredError extends Error {
    constructor() {
        super('Room must contain at least one lot before activation')
        this.name = 'RoomLotsRequiredError'
    }
}

export interface SellerRoomLog {
    room: Room
    lots: CardLot[]
    bids: Bid[]
    transcript: Array<{
        id: string
        entry_type: string
        content: string
        audio_url: string | null
        sequence_number: number
        created_at: Date
    }>
    transcript_full_text: string
}

export async function createRoom(userId: string, input: CreateRoomInput): Promise<Room> {
    const startingPriceCents = decimalStringToCents(input.starting_price)
    const reservePriceCents = input.reserve_price === undefined
        ? null
        : decimalStringToCents(input.reserve_price)

    const room = await appDb
        .insertInto('rooms')
        .values({
            seller_user_id: userId,
            title: input.title.trim(),
            description: input.description.trim(),
            starting_price_cents: startingPriceCents,
            current_price_cents: startingPriceCents,
            reserve_price_cents: reservePriceCents,
            end_time: input.end_time ? new Date(input.end_time) : null,
        })
        .returningAll()
        .executeTakeFirstOrThrow()

    return room
}

export async function getRoom(roomId: string): Promise<Room> {
    const room = await appDb
        .selectFrom('rooms')
        .selectAll()
        .where('id', '=', roomId)
        .executeTakeFirst()

    if (!room) {
        throw new RoomNotFoundError()
    }

    return room
}

export async function listRooms(status?: RoomStatus, sellerUserId?: string): Promise<Room[]> {
    let query = appDb.selectFrom('rooms').selectAll()

    if (status) {
        query = query.where('status', '=', status)
    }

    if (sellerUserId) {
        query = query.where('seller_user_id', '=', sellerUserId)
    }

    return query.orderBy('created_at', 'desc').execute()
}

export async function activateRoom(roomId: string, userId: string, userRoles: UserRole[]): Promise<Room> {
    await assertRoomManageAccess(roomId, userId, userRoles)
    await assertRoomHasLots(roomId)
    const room = await activateRoomRecord(roomId)

    if (!room) {
        const existingRoom = await getRoom(roomId)
        throw new InvalidRoomStateError(`Room must be in waiting status to activate; current status is ${existingRoom.status}`)
    }

    return room
}

export async function joinRoom(
    roomId: string,
    userId: string,
    screenName: string,
): Promise<Participant> {
    const room = await getRoom(roomId)
    if (room.status === 'closed') {
        throw new RoomClosedError()
    }

    const normalizedScreenName = screenName.trim()
    const existingParticipant = await appDb
        .selectFrom('participants')
        .selectAll()
        .where('room_id', '=', roomId)
        .where('user_id', '=', userId)
        .executeTakeFirst()

    if (existingParticipant) {
        if (existingParticipant.is_active) {
            throw new AlreadyJoinedError()
        }

        return appDb
            .updateTable('participants')
            .set({
                is_active: true,
                screen_name: normalizedScreenName,
            })
            .where('id', '=', existingParticipant.id)
            .returningAll()
            .executeTakeFirstOrThrow()
    }

    try {
        const participant = await appDb
            .insertInto('participants')
            .values({
                room_id: roomId,
                user_id: userId,
                screen_name: normalizedScreenName,
                paddle_number: sql<number>`(
                    SELECT COALESCE(MAX(p.paddle_number), 0) + 1
                    FROM hackathon.participants p
                    WHERE p.room_id = ${roomId}
                )`,
            })
            .returningAll()
            .executeTakeFirstOrThrow()

        return participant
    } catch (err: unknown) {
        if (isUniqueViolation(err)) {
            throw new AlreadyJoinedError()
        }
        throw err
    }
}

export async function leaveRoom(roomId: string, userId: string): Promise<void> {
    await appDb
        .updateTable('participants')
        .set({ is_active: false })
        .where('room_id', '=', roomId)
        .where('user_id', '=', userId)
        .where('is_active', '=', true)
        .execute()
}

export async function getParticipants(roomId: string): Promise<Participant[]> {
    return appDb
        .selectFrom('participants')
        .selectAll()
        .where('room_id', '=', roomId)
        .where('is_active', '=', true)
        .orderBy('paddle_number', 'asc')
        .execute()
}

export async function getParticipant(roomId: string, userId: string): Promise<Participant | undefined> {
    return appDb
        .selectFrom('participants')
        .selectAll()
        .where('room_id', '=', roomId)
        .where('user_id', '=', userId)
        .where('is_active', '=', true)
        .executeTakeFirst()
}

export async function addCardLot(
    roomId: string,
    userId: string,
    userRoles: UserRole[],
    input: AddCardLotInput,
): Promise<CardLot> {
    const room = await assertRoomManageAccess(roomId, userId, userRoles)

    if (room.status !== 'waiting') {
        throw new InvalidRoomStateError(`Lots can only be added while the room is waiting; current status is ${room.status}`)
    }

    return appDb
        .insertInto('card_lots')
        .values({
            room_id: roomId,
            title: input.title.trim(),
            player_name: input.player_name.trim(),
            card_set: input.card_set.trim(),
            year: input.year ?? null,
            card_number: normalizeNullableString(input.card_number),
            grader: normalizeNullableString(input.grader),
            grade: normalizeNullableString(input.grade),
            notes: normalizeNullableString(input.notes),
            reserve_price_cents: input.reserve_price === undefined
                ? null
                : decimalStringToCents(input.reserve_price),
            status: 'queued',
        })
        .returningAll()
        .executeTakeFirstOrThrow()
}

export async function listCardLots(
    roomId: string,
    userId: string,
    userRoles: UserRole[],
): Promise<CardLot[]> {
    await assertRoomManageAccess(roomId, userId, userRoles)

    return appDb
        .selectFrom('card_lots')
        .selectAll()
        .where('room_id', '=', roomId)
        .orderBy('created_at', 'asc')
        .execute()
}

export async function placeBid(
    roomId: string,
    userId: string,
    amount: string,
    source: BidSource,
): Promise<Bid> {
    const result = await placeAuctionBid({
        roomId,
        userId,
        amountCents: decimalStringToCents(amount),
        source,
    })

    if (!result.success) {
        switch (result.reason) {
            case 'room_not_found':
                throw new RoomNotFoundError()
            case 'auction_not_active':
                throw new RoomNotActiveError()
            case 'auction_expired':
                throw new AuctionExpiredError()
            case 'not_a_participant':
                throw new NotAParticipantError()
            case 'bid_too_low':
                throw new BidTooLowError()
            case 'already_highest':
                throw new AlreadyHighestBidderError()
            case 'rate_limited':
                throw new BidRateLimitedError()
        }
    }

    const bid = await appDb
        .selectFrom('bids')
        .selectAll()
        .where('id', '=', result.bid.id)
        .executeTakeFirstOrThrow()

    return bid
}

export async function getBids(roomId: string): Promise<Bid[]> {
    return appDb
        .selectFrom('bids')
        .selectAll()
        .where('room_id', '=', roomId)
        .orderBy('created_at', 'desc')
        .execute()
}

export async function closeRoom(
    roomId: string,
    userId: string,
    userRoles: UserRole[],
    winningBidId?: string,
): Promise<Room> {
    const managedRoom = await assertRoomManageAccess(roomId, userId, userRoles)

    if (managedRoom.status !== 'active') {
        throw new InvalidRoomStateError(`Room must be active to close; current status is ${managedRoom.status}`)
    }

    if (winningBidId) {
        const leadingBidId = await getLeadingBidId(roomId)
        if (leadingBidId !== winningBidId) {
            throw new RoomNotFoundError()
        }
    }

    const room = await closeAuctionRoom(roomId)

    if (!room) {
        throw new RoomNotFoundError()
    }

    return room
}

export async function getSellerRoomLog(
    roomId: string,
    userId: string,
    userRoles: UserRole[],
): Promise<SellerRoomLog> {
    await assertRoomManageAccess(roomId, userId, userRoles)

    const [room, lots, bids, transcript, transcriptLines] = await Promise.all([
        getRoom(roomId),
        appDb
            .selectFrom('card_lots')
            .selectAll()
            .where('room_id', '=', roomId)
            .orderBy('created_at', 'asc')
            .execute(),
        appDb
            .selectFrom('bids')
            .selectAll()
            .where('room_id', '=', roomId)
            .orderBy('created_at', 'desc')
            .execute(),
        appDb
            .selectFrom('auction_transcript_entries')
            .selectAll()
            .where('room_id', '=', roomId)
            .orderBy('sequence_number', 'asc')
            .execute(),
        appDb
            .selectFrom('auction_transcript_entries')
            .select(['content'])
            .where('room_id', '=', roomId)
            .orderBy('sequence_number', 'asc')
            .execute(),
    ])

    return {
        room,
        lots,
        bids,
        transcript,
        transcript_full_text: transcriptLines.map((entry) => entry.content).join('\n'),
    }
}

async function assertRoomManageAccess(
    roomId: string,
    userId: string,
    userRoles: UserRole[],
): Promise<Pick<Room, 'id' | 'seller_user_id' | 'status'>> {
    const room = await appDb
        .selectFrom('rooms')
        .select(['id', 'seller_user_id', 'status'])
        .where('id', '=', roomId)
        .executeTakeFirst()

    if (!room) {
        throw new RoomNotFoundError()
    }

    if (!hasRole(userRoles, 'admin') && room.seller_user_id !== userId) {
        throw new RoomAccessDeniedError()
    }

    return room
}

async function assertRoomHasLots(roomId: string): Promise<void> {
    const lot = await appDb
        .selectFrom('card_lots')
        .select(['id'])
        .where('room_id', '=', roomId)
        .executeTakeFirst()

    if (!lot) {
        throw new RoomLotsRequiredError()
    }
}

function normalizeNullableString(value: string | undefined): string | null {
    if (value === undefined) {
        return null
    }

    const trimmed = value.trim()
    return trimmed.length > 0 ? trimmed : null
}

function isUniqueViolation(err: unknown): boolean {
    return (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code: string }).code === '23505'
    )
}
