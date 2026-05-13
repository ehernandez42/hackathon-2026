import { appDb } from '../db/index'
import { sql } from 'kysely'
import type { BidSource, Room } from '../db/types'
import { config } from '../config'
import { auctionEventBus } from './auctionEventBus'
import { centsToDecimalString } from './currency'

type BidFailureReason =
    | 'room_not_found'
    | 'auction_not_active'
    | 'auction_expired'
    | 'not_a_participant'
    | 'bid_too_low'
    | 'already_highest'
    | 'rate_limited'

export type BidResult =
    | {
        success: true
        bid: {
            id: string
            roomId: string
            userId: string
            displayName: string
            amountCents: number
            createdAt: Date
        }
        room: {
            id: string
            currentPriceCents: number
            bidCount: number
            endTime: Date
            status: 'active' | 'closed'
            stateVersion: number
        }
    }
    | {
        success: false
        reason: BidFailureReason
    }

interface BidPlacementInput {
    roomId: string
    userId: string
    amountCents: number
    source: BidSource
}

const roomMutexes = new Map<string, Promise<void>>()
const lastBidAtByRoomAndUser = new Map<string, number>()

export async function placeBid(input: BidPlacementInput): Promise<BidResult> {
    const roomKey = `${input.roomId}:${input.userId}`
    const lastBidAt = lastBidAtByRoomAndUser.get(roomKey) ?? 0
    const minBidIntervalMs = Math.floor(1000 / Math.max(config.auctionRuntime.bidRateLimitPerSecond, 1))

    if (Date.now() - lastBidAt < minBidIntervalMs) {
        auctionEventBus.emit({ type: 'bid:rejected', roomId: input.roomId, userId: input.userId, reason: 'rate_limited' })
        return { success: false, reason: 'rate_limited' }
    }

    const result = await withRoomMutex(input.roomId, async () => {
        const transactionalResult = await appDb.transaction().execute(async (trx): Promise<BidResult> => {
            const room = await trx
                .selectFrom('rooms')
                .selectAll()
                .where('id', '=', input.roomId)
                .forUpdate()
                .executeTakeFirst()

            if (!room) {
                return { success: false, reason: 'room_not_found' }
            }

            if (room.status !== 'active') {
                return { success: false, reason: 'auction_not_active' }
            }

            if (!room.end_time || room.end_time.getTime() <= Date.now()) {
                return { success: false, reason: 'auction_expired' }
            }

            const participant = await trx
                .selectFrom('participants')
                .select(['id', 'screen_name'])
                .where('room_id', '=', input.roomId)
                .where('user_id', '=', input.userId)
                .where('is_active', '=', true)
                .executeTakeFirst()

            if (!participant) {
                return { success: false, reason: 'not_a_participant' }
            }

            const previousHighestBid = await trx
                .selectFrom('bids')
                .innerJoin('participants', 'participants.id', 'bids.participant_id')
                .select([
                    'bids.id',
                    'bids.amount_cents',
                    'participants.user_id as user_id',
                    'participants.screen_name as screen_name',
                ])
                .where('bids.room_id', '=', input.roomId)
                .where('bids.status', '=', 'valid')
                .orderBy('bids.amount_cents', 'desc')
                .orderBy('bids.created_at', 'desc')
                .executeTakeFirst()

            if (previousHighestBid?.user_id === input.userId) {
                return { success: false, reason: 'already_highest' }
            }

            const minimumAcceptedBid = Math.max(
                room.current_price_cents + config.auctionRuntime.minBidIncrementCents,
                room.starting_price_cents,
            )

            if (input.amountCents < minimumAcceptedBid) {
                return { success: false, reason: 'bid_too_low' }
            }

            if (previousHighestBid) {
                await trx
                    .updateTable('bids')
                    .set({ status: 'outbid', is_valid: false })
                    .where('id', '=', previousHighestBid.id)
                    .execute()
            }

            const now = new Date()
            const shouldExtend = room.end_time.getTime() - now.getTime() <= config.auctionRuntime.antiSnipeWindowSeconds * 1000
            const nextEndTime = shouldExtend
                ? new Date(now.getTime() + config.auctionRuntime.antiSnipeExtensionSeconds * 1000)
                : room.end_time

            const bid = await trx
                .insertInto('bids')
                .values({
                    room_id: input.roomId,
                    participant_id: participant.id,
                    amount: centsToDecimalString(input.amountCents),
                    amount_cents: input.amountCents,
                    source: input.source,
                    status: 'valid',
                    is_valid: true,
                })
                .returning(['id', 'created_at'])
                .executeTakeFirstOrThrow()

            await trx
                .updateTable('rooms')
                .set({
                    current_price_cents: input.amountCents,
                    bid_count: room.bid_count + 1,
                    state_version: room.state_version + 1,
                    end_time: nextEndTime,
                    updated_at: now,
                    last_bid_at: now,
                    first_bid_at: room.first_bid_at ?? now,
                })
                .where('id', '=', input.roomId)
                .execute()

            const result: BidResult = {
                success: true,
                bid: {
                    id: bid.id,
                    roomId: input.roomId,
                    userId: input.userId,
                    displayName: participant.screen_name,
                    amountCents: input.amountCents,
                    createdAt: bid.created_at,
                },
                room: {
                    id: input.roomId,
                    currentPriceCents: input.amountCents,
                    bidCount: room.bid_count + 1,
                    endTime: nextEndTime,
                    status: 'active',
                    stateVersion: room.state_version + 1,
                },
            }

            const previousPriceCents = previousHighestBid?.amount_cents ?? room.current_price_cents

            queueMicrotask(() => {
                auctionEventBus.emit({
                    type: 'bid:placed',
                    roomId: input.roomId,
                    userId: input.userId,
                    displayName: participant.screen_name,
                    amountCents: input.amountCents,
                    previousPriceCents,
                    bidCount: room.bid_count + 1,
                    endTime: nextEndTime,
                    stateVersion: room.state_version + 1,
                })

                if (shouldExtend) {
                    auctionEventBus.emit({
                        type: 'auction:extended',
                        roomId: input.roomId,
                        newEndTime: nextEndTime,
                        reason: 'anti_sniping',
                    })
                }
            })

            return result
        })

        return transactionalResult
    })

    if (result.success) {
        lastBidAtByRoomAndUser.set(roomKey, Date.now())
        return result
    }

    auctionEventBus.emit({ type: 'bid:rejected', roomId: input.roomId, userId: input.userId, reason: result.reason })
    return result
}

export async function closeRoom(roomId: string): Promise<Room | null> {
    const closedRoom = await appDb.transaction().execute(async (trx) => {
        const room = await trx
            .selectFrom('rooms')
            .selectAll()
            .where('id', '=', roomId)
            .forUpdate()
            .executeTakeFirst()

        if (!room) {
            return null
        }

        if (room.status === 'closed') {
            return room
        }

        const winningBid = await trx
            .selectFrom('bids')
            .innerJoin('participants', 'participants.id', 'bids.participant_id')
            .select([
                'bids.id',
                'bids.amount_cents',
                'participants.id as participant_id',
                'participants.user_id as user_id',
                'participants.screen_name as screen_name',
            ])
            .where('bids.room_id', '=', roomId)
            .where('bids.status', '=', 'valid')
            .orderBy('bids.amount_cents', 'desc')
            .orderBy('bids.created_at', 'desc')
            .executeTakeFirst()

        const now = new Date()
        const updated = await trx
            .updateTable('rooms')
            .set({
                status: 'closed',
                state_version: room.state_version + 1,
                closed_at: now,
                updated_at: now,
                end_time: room.end_time ?? now,
                winning_bid_id: winningBid?.id ?? null,
                winner_participant_id: winningBid?.participant_id ?? null,
                current_price_cents: winningBid?.amount_cents ?? room.current_price_cents,
            })
            .where('id', '=', roomId)
            .returningAll()
            .executeTakeFirst()

        if (!updated) {
            return null
        }

        queueMicrotask(() => {
            auctionEventBus.emit({
                type: 'auction:closed',
                roomId,
                winnerUserId: winningBid?.user_id ?? null,
                winnerDisplayName: winningBid?.screen_name ?? null,
                finalPriceCents: winningBid?.amount_cents ?? room.current_price_cents,
                stateVersion: room.state_version + 1,
            })
        })

        return updated
    })

    return closedRoom
}

export async function getAuctionState(roomId: string): Promise<{
    room: Room
    leadingBidder: { userId: string; displayName: string } | null
} | null> {
    const room = await appDb
        .selectFrom('rooms')
        .selectAll()
        .where('id', '=', roomId)
        .executeTakeFirst()

    if (!room) {
        return null
    }

    const leadingBidder = await appDb
        .selectFrom('bids')
        .innerJoin('participants', 'participants.id', 'bids.participant_id')
        .select([
            'participants.user_id as user_id',
            'participants.screen_name as display_name',
        ])
        .where('bids.room_id', '=', roomId)
        .where('bids.status', '=', 'valid')
        .orderBy('bids.amount_cents', 'desc')
        .orderBy('bids.created_at', 'desc')
        .executeTakeFirst()

    return {
        room,
        leadingBidder: leadingBidder
            ? { userId: leadingBidder.user_id, displayName: leadingBidder.display_name }
            : null,
    }
}

async function withRoomMutex<T>(roomId: string, fn: () => Promise<T>): Promise<T> {
    const previous = roomMutexes.get(roomId) ?? Promise.resolve()

    let release!: () => void
    const current = new Promise<void>((resolve) => {
        release = resolve
    })

    roomMutexes.set(roomId, previous.then(() => current))

    await previous

    try {
        return await fn()
    } finally {
        release()
        if (roomMutexes.get(roomId) === current) {
            roomMutexes.delete(roomId)
        }
    }
}

export async function markTranscriptAudioReady(transcriptEntryId: string, audioUrl: string | null): Promise<void> {
    await appDb
        .updateTable('auction_transcript_entries')
        .set({ audio_url: audioUrl })
        .where('id', '=', transcriptEntryId)
        .execute()
}

export async function appendTranscriptEntry(params: {
    roomId: string
    entryType: string
    content: string
    metadata?: Record<string, unknown>
}): Promise<{ id: string; sequenceNumber: number; createdAt: Date }> {
    return appDb.transaction().execute(async (trx) => {
        const room = await trx
            .selectFrom('rooms')
            .select(['next_transcript_sequence'])
            .where('id', '=', params.roomId)
            .forUpdate()
            .executeTakeFirstOrThrow()

        const sequenceNumber = room.next_transcript_sequence

        const entry = await trx
            .insertInto('auction_transcript_entries')
            .values({
                room_id: params.roomId,
                entry_type: params.entryType,
                content: params.content,
                sequence_number: sequenceNumber,
                metadata: params.metadata ?? {},
            })
            .returning(['id', 'created_at'])
            .executeTakeFirstOrThrow()

        await trx
            .updateTable('rooms')
            .set({
                next_transcript_sequence: sequenceNumber + 1,
                updated_at: new Date(),
            })
            .where('id', '=', params.roomId)
            .execute()

        return { id: entry.id, sequenceNumber, createdAt: entry.created_at }
    })
}

export async function activateRoom(roomId: string): Promise<Room | null> {
    const endTime = new Date(Date.now() + config.auction.defaultDurationSeconds * 1000)

    const room = await appDb
        .updateTable('rooms')
        .set({
            status: 'active',
            state_version: sql`state_version + 1`,
            end_time: endTime,
            updated_at: new Date(),
        })
        .where('id', '=', roomId)
        .where('status', '=', 'waiting')
        .returningAll()
        .executeTakeFirst()

    if (room) {
        auctionEventBus.emit({
            type: 'auction:started',
            roomId: room.id,
            title: room.title,
            description: room.description,
            startingPriceCents: room.starting_price_cents,
            endTime: room.end_time ?? endTime,
            stateVersion: room.state_version,
        })
    }

    return room ?? null
}

export async function getLeadingBidId(roomId: string): Promise<string | null> {
    const bid = await appDb
        .selectFrom('bids')
        .select(['id'])
        .where('room_id', '=', roomId)
        .where('status', '=', 'valid')
        .orderBy('amount_cents', 'desc')
        .orderBy('created_at', 'desc')
        .executeTakeFirst()

    return bid?.id ?? null
}

export async function getRoomStateVersion(roomId: string): Promise<number | null> {
    const room = await appDb
        .selectFrom('rooms')
        .select(['state_version'])
        .where('id', '=', roomId)
        .executeTakeFirst()

    return room?.state_version ?? null
}
