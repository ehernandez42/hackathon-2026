import { config } from '../config'
import { formatAuctionAmount } from './currency'

export type NarrationReason =
    | 'auction_opened'
    | 'bid_accepted'
    | 'countdown_warning'
    | 'item_sold'
    | 'item_passed'

export interface NarrationPlan {
    reason: NarrationReason
    entryType: string
    priority: number
    text: string
    cancellationScope: 'same-or-older-state'
}

export function narrationPriority(reason: NarrationReason): number {
    switch (reason) {
        case 'item_sold':
        case 'item_passed':
            return 100
        case 'bid_accepted':
            return 90
        case 'auction_opened':
            return 80
        case 'countdown_warning':
            return 70
        default:
            return 10
    }
}

export function planAuctionOpenedNarration(startingPriceCents: number): NarrationPlan {
    return {
        reason: 'auction_opened',
        entryType: 'auction_started',
        priority: narrationPriority('auction_opened'),
        text: `Opening at ${formatAuctionAmount(startingPriceCents)} dollars`,
        cancellationScope: 'same-or-older-state',
    }
}

export function planBidAcceptedNarration(amountCents: number): NarrationPlan {
    const nextAmount = amountCents + config.auctionRuntime.minBidIncrementCents

    return {
        reason: 'bid_accepted',
        entryType: 'bid_accepted',
        priority: narrationPriority('bid_accepted'),
        text: `I have ${formatAuctionAmount(amountCents)} dollars. Looking for ${formatAuctionAmount(nextAmount)}`,
        cancellationScope: 'same-or-older-state',
    }
}

export function planCountdownNarration(kind: 'going_once' | 'going_twice', amountCents: number): NarrationPlan {
    return {
        reason: 'countdown_warning',
        entryType: kind,
        priority: narrationPriority('countdown_warning'),
        text: kind === 'going_once'
            ? `Going once at ${formatAuctionAmount(amountCents)}`
            : `Going twice at ${formatAuctionAmount(amountCents)}`,
        cancellationScope: 'same-or-older-state',
    }
}

export function planAuctionClosedNarration(finalPriceCents: number, hasWinner: boolean): NarrationPlan {
    if (!hasWinner) {
        return {
            reason: 'item_passed',
            entryType: 'auction_closed',
            priority: narrationPriority('item_passed'),
            text: 'Passed',
            cancellationScope: 'same-or-older-state',
        }
    }

    return {
        reason: 'item_sold',
        entryType: 'auction_closed',
        priority: narrationPriority('item_sold'),
        text: `Sold for ${formatAuctionAmount(finalPriceCents)} dollars`,
        cancellationScope: 'same-or-older-state',
    }
}
