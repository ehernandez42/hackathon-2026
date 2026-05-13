import https from 'node:https'
import { config } from '../config'
import type { NarrationAudioProvider, SynthesizeNarrationInput, SynthesizeNarrationResult } from './narrationAudioProvider'

export class ElevenLabsNarrationProvider implements NarrationAudioProvider {
    async synthesize(input: SynthesizeNarrationInput): Promise<SynthesizeNarrationResult> {
        const audioBuffer = await synthesizeSpeech(input.text)

        return {
            audioBuffer,
            contentType: 'audio/mpeg',
            provider: 'elevenlabs',
            generatedAt: new Date().toISOString(),
        }
    }
}

export async function synthesizeSpeech(text: string): Promise<Buffer | null> {
    if (!config.elevenlabs.apiKey) {
        return null
    }

    const body = JSON.stringify({
        text,
        model_id: config.auctionRuntime.ttsModel,
    })

    return new Promise<Buffer | null>((resolve) => {
        const req = https.request({
            hostname: 'api.elevenlabs.io',
            path: `/v1/text-to-speech/${config.elevenlabs.voiceId}`,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(body),
                'xi-api-key': config.elevenlabs.apiKey,
                Accept: 'audio/mpeg',
            },
            timeout: 15_000,
        }, (res) => {
            const chunks: Buffer[] = []

            res.on('data', (chunk) => {
                chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
            })

            res.on('end', () => {
                if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
                    resolve(Buffer.concat(chunks))
                    return
                }

                console.error('[ElevenLabs] TTS request failed:', res.statusCode, Buffer.concat(chunks).toString())
                resolve(null)
            })
        })

        req.on('timeout', () => {
            console.error('[ElevenLabs] TTS request timed out')
            req.destroy()
            resolve(null)
        })

        req.on('error', (err) => {
            console.error('[ElevenLabs] TTS request failed:', err)
            resolve(null)
        })

        req.write(body)
        req.end()
    })
}
