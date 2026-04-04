import { sql } from 'kysely'
import { appDb } from '../db/index'
import type {
    Room,
    Participant,
    Bid,
    RoomStatus,
    BidSource,
} from '../db/types'
import {
    activateRoom as activateRoomRecord,
    closeRoom as closeAuctionRoom,
    getLeadingBidId,
    placeBid as placeAuctionBid,
} from '../services/biddingService'
import { decimalStringToCents } from '../services/currency'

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

export async function createRoom(): Promise<Room> {
    const room = await appDb
        .insertInto('rooms')
        .values({})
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

export async function listRooms(status?: RoomStatus): Promise<Room[]> {
    let query = appDb.selectFrom('rooms').selectAll()

    if (status) {
        query = query.where('status', '=', status)
    }

    return query.orderBy('created_at', 'desc').execute()
}

export async function activateRoom(roomId: string): Promise<Room> {
    const room = await activateRoomRecord(roomId)

    if (!room) {
        throw new RoomNotFoundError()
    }

    return room
}

export async function joinRoom(
    roomId: string,
    userId: string,
    screenName: string,
): Promise<Participant> {
    try {
        const participant = await appDb
            .insertInto('participants')
            .values({
                room_id: roomId,
                user_id: userId,
                screen_name: screenName.trim(),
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

export async function closeRoom(roomId: string, winningBidId?: string): Promise<Room> {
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

function isUniqueViolation(err: unknown): boolean {
    return (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code: string }).code === '23505'
    )
}
