import type WebSocket from 'ws'
import type { RoomState } from '../types'
import { broadcastToRoom, deleteRoomState } from './rooms'
import { speakToRoom } from '../services/elevenlabs'
import {
    narrateNewBid,
    narrateCountdownWarning,
    narrateAuctionEnd,
    narrateAuctionStart,
} from '../services/narration'
import { placeBid as persistBid, closeRoom as persistCloseRoom } from '../auction-rooms/service'
import { config } from '../config'

const BID_RATE_LIMIT_MS = 1_000

export interface ValidatedBid {
    amount: number
    userId: string
    username: string
}

export type BidRejectionReason =
    | 'auction_not_active'
    | 'not_a_participant'
    | 'bid_too_low'
    | 'rate_limited'

export type BidResult =
    | { ok: true; bid: ValidatedBid }
    | { ok: false; reason: BidRejectionReason }

export function validateAndApplyBid(
    state: RoomState,
    ws: WebSocket,
    amount: number,
): BidResult {
    if (state.status !== 'active') {
        return { ok: false, reason: 'auction_not_active' }
    }

    const participant = state.participants.get(ws)
    if (!participant) {
        return { ok: false, reason: 'not_a_participant' }
    }

    const now = Date.now()
    const lastBid = state.lastBidAt.get(participant.userId) ?? 0
    if (now - lastBid < BID_RATE_LIMIT_MS) {
        return { ok: false, reason: 'rate_limited' }
    }

    const minimumBid = state.currentBid + state.minIncrement
    if (amount < minimumBid) {
        return { ok: false, reason: 'bid_too_low' }
    }

    return { ok: true, bid: { amount, userId: participant.userId, username: participant.username } }
}

export async function applyAcceptedBid(
    state: RoomState,
    bid: ValidatedBid,
): Promise<void> {
    state.lastBidAt.set(bid.userId, Date.now())
    state.currentBid = bid.amount

    // Persist to DB (fire-and-forget — we need the bid ID for highestBidder)
    let bidId: string | undefined
    try {
        const persisted = await persistBid(state.id, bid.userId, String(bid.amount), 'typed')
        bidId = persisted.id
    } catch (err) {
        console.error('[Auction] Failed to persist bid to DB:', err)
    }

    state.highestBidder = {
        userId: bid.userId,
        username: bid.username,
        bidId: bidId ?? 'unknown',
    }

    // Anti-sniping: reset timer if in last ANTI_SNIPE_SECONDS
    const antiSnipeSeconds = config.auction.antiSnipeSeconds
    if (state.timeRemaining < antiSnipeSeconds) {
        state.timeRemaining = antiSnipeSeconds
    }

    broadcastToRoom(state, {
        type: 'new_bid',
        userId: bid.userId,
        username: bid.username,
        amount: bid.amount,
        timeRemaining: state.timeRemaining,
    })

    speakToRoom(state, narrateNewBid(bid.username, bid.amount, state.minIncrement)).catch(
        (err) => console.error('[Auction] Narration error after bid:', err),
    )
}

export function startAuction(state: RoomState): void {
    if (state.status !== 'waiting') {
        return
    }

    state.status = 'active'
    state.timeRemaining = config.auction.defaultDurationSeconds

    broadcastToRoom(state, {
        type: 'auction_start',
        item: state.item,
        startingPrice: state.startingPrice,
        duration: state.timeRemaining,
    })

    speakToRoom(state, narrateAuctionStart(state.item, state.startingPrice)).catch(
        (err) => console.error('[Auction] Narration error on start:', err),
    )

    state.timerInterval = setInterval(() => tickCountdown(state), 1_000)
}

function tickCountdown(state: RoomState): void {
    state.timeRemaining -= 1

    broadcastToRoom(state, {
        type: 'countdown_tick',
        timeRemaining: state.timeRemaining,
    })

    if (state.timeRemaining === 30 || state.timeRemaining === 10) {
        speakToRoom(state, narrateCountdownWarning(state.timeRemaining)).catch(
            (err) => console.error('[Auction] Narration error during countdown:', err),
        )
    }

    if (state.timeRemaining <= 0) {
        finalizeAuction(state)
    }
}

function finalizeAuction(state: RoomState): void {
    if (state.timerInterval) {
        clearInterval(state.timerInterval)
        state.timerInterval = null
    }

    state.status = 'ended'

    broadcastToRoom(state, {
        type: 'auction_end',
        winner: state.highestBidder
            ? { userId: state.highestBidder.userId, username: state.highestBidder.username }
            : null,
        winningBid: state.currentBid,
        item: state.item,
    })

    const narration = narrateAuctionEnd(state.highestBidder, state.currentBid, state.item)
    speakToRoom(state, narration).catch(
        (err) => console.error('[Auction] Narration error on end:', err),
    )

    persistAuctionClose(state)

    // Schedule room cleanup after 5 minutes
    setTimeout(() => deleteRoomState(state.id), 5 * 60 * 1_000)
}

async function persistAuctionClose(state: RoomState): Promise<void> {
    if (!state.highestBidder?.bidId || state.highestBidder.bidId === 'unknown') {
        console.log(`[Auction] Room ${state.id} ended with no valid bids — skipping DB close`)
        return
    }

    try {
        await persistCloseRoom(state.id, state.highestBidder.bidId)
        console.log(`[Auction] Room ${state.id} closed in DB. Winner: ${state.highestBidder.username}`)
    } catch (err) {
        console.error('[Auction] Failed to persist room close to DB:', err)
    }
}
