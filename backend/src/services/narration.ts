import type { AuctionItem, HighestBidder } from '../types'

export function narrateAuctionStart(item: AuctionItem, startingPrice: number): string {
    return `Welcome to the auction! Today's item is ${item.name}. Bidding starts at ${formatCurrency(startingPrice)}. Let's begin!`
}

export function narrateNewBid(username: string, amount: number, increment: number): string {
    const next = amount + increment
    return `${username} bids ${formatCurrency(amount)}! Do I hear ${formatCurrency(next)}?`
}

export function narrateCountdownWarning(secondsRemaining: number): string {
    if (secondsRemaining === 10) {
        return `Going once... do I hear any final bids? Ten seconds remaining!`
    }
    return `Going once... going twice... thirty seconds remaining!`
}

export function narrateAuctionEnd(winner: HighestBidder | null, amount: number, item: AuctionItem): string {
    if (!winner) {
        return `No takers? The item has been passed.`
    }
    return `Sold to ${winner.username} for ${formatCurrency(amount)}! Congratulations!`
}

function formatCurrency(amount: number): string {
    return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
}
