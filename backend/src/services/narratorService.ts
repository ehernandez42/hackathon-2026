import { appDb } from '../db/index'
import { auctionEventBus } from './auctionEventBus'
import { appendTranscriptEntry } from './biddingService'
import { fallbackNarration, generateNarration, type GenerateNarrationInput } from './llmNarratorClient'
import { config } from '../config'

interface PendingBidBurst {
    timer: ReturnType<typeof setTimeout> | null
    latestDisplayName: string
    latestAmountCents: number
    bidCount: number
}

class NarratorService {
    private initialized = false
    private readonly pendingBidBursts = new Map<string, PendingBidBurst>()

    initialize(): void {
        if (this.initialized) {
            return
        }

        this.initialized = true

        auctionEventBus.subscribe(async (event) => {
            switch (event.type) {
                case 'auction:started':
                    await this.createNarration(event.roomId, 'auction_started', {
                        eventType: 'auction_started',
                        roomTitle: event.title,
                        roomDescription: event.description,
                        currentPriceCents: event.startingPriceCents,
                    })
                    break
                case 'bid:placed':
                    this.scheduleBidBurst(event.roomId, event.displayName, event.amountCents, event.bidCount)
                    break
                case 'auction:going_once':
                    await this.flushBidBurst(event.roomId)
                    await this.createNarration(event.roomId, 'going_once', {
                        eventType: 'going_once',
                        ...(await this.loadRoomInput(event.roomId, event.currentPriceCents)),
                        leadingBidder: event.leadingBidder,
                    })
                    break
                case 'auction:going_twice':
                    await this.flushBidBurst(event.roomId)
                    await this.createNarration(event.roomId, 'going_twice', {
                        eventType: 'going_twice',
                        ...(await this.loadRoomInput(event.roomId, event.currentPriceCents)),
                        leadingBidder: event.leadingBidder,
                    })
                    break
                case 'auction:closed':
                    await this.flushBidBurst(event.roomId)
                    await this.createNarration(event.roomId, 'auction_closed', {
                        eventType: 'auction_closed',
                        ...(await this.loadRoomInput(event.roomId, event.finalPriceCents)),
                        displayName: event.winnerDisplayName,
                    })
                    break
            }
        })
    }

    private scheduleBidBurst(roomId: string, latestDisplayName: string, latestAmountCents: number, bidCount: number): void {
        const current = this.pendingBidBursts.get(roomId)
        if (current?.timer) {
            clearTimeout(current.timer)
        }

        const next: PendingBidBurst = {
            latestDisplayName,
            latestAmountCents,
            bidCount,
            timer: setTimeout(() => {
                void this.flushBidBurst(roomId)
            }, config.auctionRuntime.narratorDebounceMs),
        }

        this.pendingBidBursts.set(roomId, next)
    }

    private async flushBidBurst(roomId: string): Promise<void> {
        const pending = this.pendingBidBursts.get(roomId)
        if (!pending) {
            return
        }

        if (pending.timer) {
            clearTimeout(pending.timer)
        }

        this.pendingBidBursts.delete(roomId)

        await this.createNarration(roomId, 'bid_burst', {
            eventType: 'bid_burst',
            ...(await this.loadRoomInput(roomId, pending.latestAmountCents)),
            displayName: pending.latestDisplayName,
            bidCount: pending.bidCount,
        })
    }

    private async createNarration(roomId: string, entryType: string, input: GenerateNarrationInput): Promise<void> {
        let text: string

        try {
            text = await generateNarration(input)
        } catch {
            text = fallbackNarration(input)
        }

        const transcript = await appendTranscriptEntry({
            roomId,
            entryType,
            content: text,
            metadata: { eventType: input.eventType },
        })

        auctionEventBus.emit({
            type: 'narration:ready',
            roomId,
            transcriptEntryId: transcript.id,
            sequenceNumber: transcript.sequenceNumber,
            entryType,
            text,
        })
    }

    private async loadRoomInput(roomId: string, currentPriceCents: number): Promise<Pick<GenerateNarrationInput, 'roomTitle' | 'roomDescription' | 'currentPriceCents'>> {
        const room = await appDb
            .selectFrom('rooms')
            .select(['title', 'description'])
            .where('id', '=', roomId)
            .executeTakeFirstOrThrow()

        return {
            roomTitle: room.title,
            roomDescription: room.description,
            currentPriceCents,
        }
    }
}

export const narratorService = new NarratorService()
