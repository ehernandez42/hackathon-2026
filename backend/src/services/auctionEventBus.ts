export type AuctionEvent =
    | { type: 'auction:started'; roomId: string; title: string; description: string; startingPriceCents: number; endTime: Date; stateVersion: number }
    | { type: 'bid:placed'; roomId: string; userId: string; displayName: string; amountCents: number; previousPriceCents: number; bidCount: number; endTime: Date; stateVersion: number }
    | { type: 'bid:rejected'; roomId: string; userId: string; reason: string }
    | { type: 'auction:extended'; roomId: string; newEndTime: Date; reason: string }
    | { type: 'auction:going_once'; roomId: string; currentPriceCents: number; leadingBidder: string | null; stateVersion: number }
    | { type: 'auction:going_twice'; roomId: string; currentPriceCents: number; leadingBidder: string | null; stateVersion: number }
    | { type: 'auction:closed'; roomId: string; winnerUserId: string | null; winnerDisplayName: string | null; finalPriceCents: number; stateVersion: number }
    | { type: 'narration:ready'; roomId: string; messageId: string; transcriptEntryId: string; sequenceNumber: number; entryType: string; text: string; stateVersion: number; priority: number; reason: string; voice: string; speed: number }
    | { type: 'narration:cancel'; roomId: string; upToStateVersion: number; messageId: string; priority: number }
    | { type: 'narration:audio_ready'; roomId: string; messageId: string; transcriptEntryId: string; sequenceNumber: number; entryType: string; text: string; stateVersion: number; priority: number; reason: string; audioUrl: string | null }
    | { type: 'room:audio_ready'; roomId: string; audioUrl: string; audioKind: 'narration' | 'effect' | 'custom'; messageId?: string; transcriptEntryId?: string; sequenceNumber?: number; entryType?: string; text?: string; stateVersion?: number; priority?: number; reason?: string }

type Listener<TEvent extends AuctionEvent = AuctionEvent> = (event: TEvent) => void | Promise<void>

class AuctionEventBus {
    private readonly listeners = new Set<Listener>()

    subscribe<TEvent extends AuctionEvent>(listener: Listener<TEvent>): () => void {
        this.listeners.add(listener as Listener)
        return () => {
            this.listeners.delete(listener as Listener)
        }
    }

    emit<TEvent extends AuctionEvent>(event: TEvent): void {
        for (const listener of this.listeners) {
            Promise.resolve(listener(event)).catch((err) => {
                console.error('[AuctionEventBus] Subscriber failed:', err)
            })
        }
    }
}

export const auctionEventBus = new AuctionEventBus()
