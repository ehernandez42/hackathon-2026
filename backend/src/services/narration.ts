import { formatCents } from './currency'

interface AuctionItemNarration {
    name: string
}

interface WinnerNarration {
    username: string
}

export function narrateAuctionStart(item: AuctionItemNarration, startingPriceCents: number): string {
    return `Welcome to the auction! Today's item is ${item.name}. Bidding starts at ${formatCents(startingPriceCents)}. Let's begin!`
}

export function narrateNewBid(username: string, amountCents: number, incrementCents: number): string {
    const next = amountCents + incrementCents
    return `${username} bids ${formatCents(amountCents)}! Do I hear ${formatCents(next)}?`
}

export function narrateCountdownWarning(secondsRemaining: number): string {
    if (secondsRemaining === 10) {
        return `Going once... do I hear any final bids? Ten seconds remaining!`
    }
    return `Going once... going twice... thirty seconds remaining!`
}

export function narrateAuctionEnd(winner: WinnerNarration | null, amountCents: number, _item: AuctionItemNarration): string {
    if (!winner) {
        return `No takers? The item has been passed.`
    }
    return `Sold to ${winner.username} for ${formatCents(amountCents)}! Congratulations!`
}
