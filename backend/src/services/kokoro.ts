import { config } from '../config'
import type { NarrationAudioProvider, SynthesizeNarrationInput, SynthesizeNarrationResult } from './narrationAudioProvider'

export class KokoroNarrationProvider implements NarrationAudioProvider {
    async synthesize(input: SynthesizeNarrationInput): Promise<SynthesizeNarrationResult> {
        if (!config.kokoro.baseUrl) {
            console.warn('[Kokoro] No KOKORO_BASE_URL configured; narration audio generation is disabled')
            return emptyResult()
        }

        try {
            const response = await fetch(`${config.kokoro.baseUrl}${config.kokoro.synthesizePath}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(config.kokoro.apiKey ? { Authorization: `Bearer ${config.kokoro.apiKey}` } : {}),
                },
                body: JSON.stringify({
                    text: input.text,
                    voice: input.voice,
                    speed: input.speed,
                    format: 'wav',
                }),
            })

            if (!response.ok) {
                console.error('[Kokoro] Narration request failed:', response.status, await response.text())
                return emptyResult()
            }

            const audioBuffer = Buffer.from(await response.arrayBuffer())

            return {
                audioBuffer,
                contentType: response.headers.get('content-type') || 'audio/wav',
                provider: 'kokoro',
                generatedAt: new Date().toISOString(),
            }
        } catch (err) {
            console.error('[Kokoro] Narration request failed:', err)
            return emptyResult()
        }
    }
}

function emptyResult(): SynthesizeNarrationResult {
    return {
        audioBuffer: null,
        contentType: 'audio/wav',
        provider: 'kokoro',
        generatedAt: new Date().toISOString(),
    }
}
