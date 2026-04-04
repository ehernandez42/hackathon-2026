import { promises as fs } from 'node:fs'
import path from 'node:path'
import { auctionEventBus } from './auctionEventBus'
import { synthesizeSpeech } from './elevenlabs'
import { config } from '../config'
import { markTranscriptAudioReady } from './biddingService'

class TtsService {
    private initialized = false
    private readonly roomQueues = new Map<string, Promise<void>>()

    initialize(): void {
        if (this.initialized) {
            return
        }

        this.initialized = true

        auctionEventBus.subscribe(async (event) => {
            if (event.type !== 'narration:ready') {
                return
            }

            await this.enqueue(event.roomId, async () => {
                const audioBuffer = await synthesizeSpeech(event.text)
                const audioUrl = audioBuffer
                    ? await this.persistAudioClip(event.roomId, event.transcriptEntryId, audioBuffer)
                    : null

                await markTranscriptAudioReady(event.transcriptEntryId, audioUrl)

                auctionEventBus.emit({
                    type: 'narration:audio_ready',
                    roomId: event.roomId,
                    transcriptEntryId: event.transcriptEntryId,
                    sequenceNumber: event.sequenceNumber,
                    entryType: event.entryType,
                    text: event.text,
                    audioUrl,
                })
            })
        })
    }

    private async enqueue(roomId: string, fn: () => Promise<void>): Promise<void> {
        const previous = this.roomQueues.get(roomId) ?? Promise.resolve()
        const current = previous
            .catch(() => undefined)
            .then(fn)
            .catch((err) => {
                console.error('[TTS] Failed to generate audio clip:', err)
            })

        this.roomQueues.set(roomId, current)
        await current
    }

    private async persistAudioClip(roomId: string, transcriptEntryId: string, buffer: Buffer): Promise<string> {
        const outputDir = path.join(process.cwd(), 'generated', 'audio', roomId)
        await fs.mkdir(outputDir, { recursive: true })

        const filename = `${transcriptEntryId}.mp3`
        await fs.writeFile(path.join(outputDir, filename), buffer)

        return `${config.auctionRuntime.transcriptAudioBaseUrl.replace(/\/$/, '')}/${roomId}/${filename}`
    }
}

export const ttsService = new TtsService()
