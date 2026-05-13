import { config } from '../config'
import { auctionEventBus } from './auctionEventBus'
import { appendTranscriptEntry, getRoomStateVersion, markTranscriptAudioReady } from './biddingService'
import { ElevenLabsNarrationProvider } from './elevenlabs'
import { KokoroNarrationProvider } from './kokoro'
import type { NarrationAudioProvider } from './narrationAudioProvider'
import {
    planAuctionClosedNarration,
    planAuctionOpenedNarration,
    planBidAcceptedNarration,
    planCountdownNarration,
    type NarrationPlan,
} from './narrationPlanner'
import { UploadAudioService } from './uploadAudioService'

interface NarrationJob {
    roomId: string
    messageId: string
    transcriptEntryId: string
    sequenceNumber: number
    entryType: string
    text: string
    stateVersion: number
    priority: number
    reason: string
    voice: string
    speed: number
}

class NarrationService {
    private initialized = false
    private readonly roomQueues = new Map<string, Promise<void>>()
    private readonly uploadAudioService = new UploadAudioService()
    private readonly provider = resolveNarrationProvider()

    initialize(): void {
        if (this.initialized) {
            return
        }

        this.initialized = true

        auctionEventBus.subscribe(async (event) => {
            switch (event.type) {
                case 'auction:started':
                    await this.createNarrationFromPlan(event.roomId, event.stateVersion, planAuctionOpenedNarration(event.startingPriceCents))
                    break
                case 'bid:placed':
                    await this.createNarrationFromPlan(event.roomId, event.stateVersion, planBidAcceptedNarration(event.amountCents))
                    break
                case 'auction:going_once':
                    await this.createNarrationFromPlan(event.roomId, event.stateVersion, planCountdownNarration('going_once', event.currentPriceCents))
                    break
                case 'auction:going_twice':
                    await this.createNarrationFromPlan(event.roomId, event.stateVersion, planCountdownNarration('going_twice', event.currentPriceCents))
                    break
                case 'auction:closed':
                    await this.createNarrationFromPlan(
                        event.roomId,
                        event.stateVersion,
                        planAuctionClosedNarration(event.finalPriceCents, Boolean(event.winnerUserId)),
                    )
                    break
            }
        })
    }

    private async createNarrationFromPlan(roomId: string, stateVersion: number, plan: NarrationPlan): Promise<void> {
        const transcript = await appendTranscriptEntry({
            roomId,
            entryType: plan.entryType,
            content: plan.text,
            metadata: {
                stateVersion,
                priority: plan.priority,
                reason: plan.reason,
                cancellationScope: plan.cancellationScope,
                voice: config.auctionRuntime.ttsVoiceId,
                speed: 1,
            },
        })

        const job: NarrationJob = {
            roomId,
            messageId: transcript.id,
            transcriptEntryId: transcript.id,
            sequenceNumber: transcript.sequenceNumber,
            entryType: plan.entryType,
            text: plan.text,
            stateVersion,
            priority: plan.priority,
            reason: plan.reason,
            voice: config.auctionRuntime.ttsVoiceId,
            speed: 1,
        }

        auctionEventBus.emit({
            type: 'narration:cancel',
            roomId,
            upToStateVersion: Math.max(stateVersion - 1, 0),
            messageId: job.messageId,
            priority: job.priority,
        })

        auctionEventBus.emit({
            type: 'narration:ready',
            roomId,
            messageId: job.messageId,
            transcriptEntryId: job.transcriptEntryId,
            sequenceNumber: job.sequenceNumber,
            entryType: job.entryType,
            text: job.text,
            stateVersion: job.stateVersion,
            priority: job.priority,
            reason: job.reason,
            voice: job.voice,
            speed: job.speed,
        })

        void this.enqueue(roomId, async () => {
            await this.synthesizeNarration(job)
        })
    }

    private async synthesizeNarration(job: NarrationJob): Promise<void> {
        const synthesis = await this.provider.synthesize({
            text: job.text,
            voice: job.voice,
            speed: job.speed,
        })

        if (!synthesis.audioBuffer) {
            await markTranscriptAudioReady(job.transcriptEntryId, null)
            auctionEventBus.emit({
                type: 'narration:audio_ready',
                roomId: job.roomId,
                messageId: job.messageId,
                transcriptEntryId: job.transcriptEntryId,
                sequenceNumber: job.sequenceNumber,
                entryType: job.entryType,
                text: job.text,
                stateVersion: job.stateVersion,
                priority: job.priority,
                reason: job.reason,
                audioUrl: null,
            })
            return
        }

        const isCurrent = await this.isCurrentStateVersion(job.roomId, job.stateVersion)
        if (!isCurrent) {
            return
        }

        const audioUrl = await this.persistAudioClip(job, synthesis.audioBuffer, synthesis.contentType)
        await markTranscriptAudioReady(job.transcriptEntryId, audioUrl)

        const stillCurrent = await this.isCurrentStateVersion(job.roomId, job.stateVersion)
        if (!stillCurrent) {
            return
        }

        auctionEventBus.emit({
            type: 'narration:audio_ready',
            roomId: job.roomId,
            messageId: job.messageId,
            transcriptEntryId: job.transcriptEntryId,
            sequenceNumber: job.sequenceNumber,
            entryType: job.entryType,
            text: job.text,
            stateVersion: job.stateVersion,
            priority: job.priority,
            reason: job.reason,
            audioUrl,
        })

        auctionEventBus.emit({
            type: 'room:audio_ready',
            roomId: job.roomId,
            audioUrl,
            audioKind: 'narration',
            messageId: job.messageId,
            transcriptEntryId: job.transcriptEntryId,
            sequenceNumber: job.sequenceNumber,
            entryType: job.entryType,
            text: job.text,
            stateVersion: job.stateVersion,
            priority: job.priority,
            reason: job.reason,
        })
    }

    private async enqueue(roomId: string, fn: () => Promise<void>): Promise<void> {
        const previous = this.roomQueues.get(roomId) ?? Promise.resolve()
        const current = previous
            .catch(() => undefined)
            .then(fn)
            .catch((err) => {
                console.error('[Narration] Failed to synthesize audio clip:', err)
            })

        this.roomQueues.set(roomId, current)
        await current
    }

    private async isCurrentStateVersion(roomId: string, expectedStateVersion: number): Promise<boolean> {
        const currentStateVersion = await getRoomStateVersion(roomId)
        return currentStateVersion === expectedStateVersion
    }

    private async persistAudioClip(job: NarrationJob, buffer: Buffer, contentType: string): Promise<string> {
        const extension = contentType.includes('mpeg') ? 'mp3' : 'wav'
        const filename = `${job.messageId}.${extension}`
        return this.uploadAudioService.uploadAudioClip(job.roomId, filename, buffer, contentType)
    }
}

function resolveNarrationProvider(): NarrationAudioProvider {
    if (config.auctionRuntime.ttsProvider === 'elevenlabs') {
        return new ElevenLabsNarrationProvider()
    }

    return new KokoroNarrationProvider()
}

export const narrationService = new NarrationService()
