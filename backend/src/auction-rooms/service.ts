import { sql } from 'kysely'
import { appDb } from '../db/index'
import type { Room, Participant, Bid, RoomStatus, BidSource } from '../db/types'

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

    return query.execute()
}

export async function activateRoom(roomId: string): Promise<Room> {
    const room = await appDb
        .updateTable('rooms')
        .set({ status: 'active' })
        .where('id', '=', roomId)
        .where('status', '=', 'waiting')
        .returningAll()
        .executeTakeFirst()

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
        .execute()
}

export async function placeBid(
    roomId: string,
    userId: string,
    amount: string,
    source: BidSource,
): Promise<Bid> {
    return appDb.transaction().execute(async (trx) => {
        const room = await trx
            .selectFrom('rooms')
            .select(['id', 'status', 'first_bid_at'])
            .where('id', '=', roomId)
            .executeTakeFirst()

        if (!room) {
            throw new RoomNotFoundError()
        }

        if (room.status !== 'active') {
            throw new RoomNotActiveError()
        }

        const participant = await trx
            .selectFrom('participants')
            .select(['id'])
            .where('room_id', '=', roomId)
            .where('user_id', '=', userId)
            .where('is_active', '=', true)
            .executeTakeFirst()

        if (!participant) {
            throw new NotAParticipantError()
        }

        const currentMax = await trx
            .selectFrom('bids')
            .select(trx.fn.max('amount').as('max_amount'))
            .where('room_id', '=', roomId)
            .where('is_valid', '=', true)
            .executeTakeFirst()

        const maxAmount = currentMax?.max_amount ? parseFloat(currentMax.max_amount) : 0
        if (parseFloat(amount) <= maxAmount) {
            throw new BidTooLowError()
        }

        const bid = await trx
            .insertInto('bids')
            .values({
                room_id: roomId,
                participant_id: participant.id,
                amount,
                source,
            })
            .returningAll()
            .executeTakeFirstOrThrow()

        if (!room.first_bid_at) {
            await trx
                .updateTable('rooms')
                .set({ first_bid_at: new Date() })
                .where('id', '=', roomId)
                .execute()
        }

        return bid
    })
}

export async function getBids(roomId: string): Promise<Bid[]> {
    return appDb
        .selectFrom('bids')
        .selectAll()
        .where('room_id', '=', roomId)
        .orderBy('created_at', 'desc')
        .execute()
}

export async function closeRoom(roomId: string, winningBidId: string): Promise<Room> {
    return appDb.transaction().execute(async (trx) => {
        const bid = await trx
            .selectFrom('bids')
            .select(['id', 'participant_id', 'room_id'])
            .where('id', '=', winningBidId)
            .executeTakeFirst()

        if (!bid || bid.room_id !== roomId) {
            throw new RoomNotFoundError()
        }

        const room = await trx
            .updateTable('rooms')
            .set({
                status: 'closed',
                closed_at: new Date(),
                winning_bid_id: winningBidId,
                winner_participant_id: bid.participant_id,
            })
            .where('id', '=', roomId)
            .returningAll()
            .executeTakeFirst()

        if (!room) {
            throw new RoomNotFoundError()
        }

        return room
    })
}

function isUniqueViolation(err: unknown): boolean {
    return (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code: string }).code === '23505'
    )
}
