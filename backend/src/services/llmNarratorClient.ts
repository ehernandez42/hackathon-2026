import { formatCents } from './currency'

export interface GenerateNarrationInput {
    roomTitle: string
    roomDescription: string
    eventType: string
    currentPriceCents: number
    displayName?: string | null
    bidCount?: number
    leadingBidder?: string | null
}

export async function generateNarration(_input: GenerateNarrationInput): Promise<string> {
    throw new Error('No LLM narrator provider configured')
}

export function fallbackNarration(input: GenerateNarrationInput): string {
    switch (input.eventType) {
        case 'auction_started':
            return `Welcome to the auction for ${input.roomTitle}. Opening at ${formatCents(input.currentPriceCents)}.`
        case 'bid_burst':
            if (input.displayName) {
                return `${input.displayName} leads at ${formatCents(input.currentPriceCents)}. Bid count is now ${input.bidCount ?? 1}.`
            }
            return `The current bid is ${formatCents(input.currentPriceCents)}.`
        case 'going_once':
            return `Going once at ${formatCents(input.currentPriceCents)}${input.leadingBidder ? ` to ${input.leadingBidder}` : ''}.`
        case 'going_twice':
            return `Going twice at ${formatCents(input.currentPriceCents)}${input.leadingBidder ? ` to ${input.leadingBidder}` : ''}.`
        case 'auction_closed':
            if (input.displayName) {
                return `Sold to ${input.displayName} for ${formatCents(input.currentPriceCents)}.`
            }
            return `The lot closes without a winning bidder.`
        default:
            return `Current bid is ${formatCents(input.currentPriceCents)}.`
    }
}
