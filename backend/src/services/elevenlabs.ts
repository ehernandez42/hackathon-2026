import WebSocket from 'ws'
import { config } from '../config'
import type { RoomState } from '../types'
import { broadcastBinaryToRoom } from '../ws/rooms'

const ELEVENLABS_WS_URL = `wss://api.elevenlabs.io/v1/text-to-speech/${config.elevenlabs.voiceId}/stream-input`

const VOICE_SETTINGS = {
    stability: 0.5,
    similarity_boost: 0.8,
    style: 0.0,
    use_speaker_boost: false,
}

const BOS_MESSAGE = JSON.stringify({
    text: ' ',
    voice_settings: VOICE_SETTINGS,
    xi_api_key: config.elevenlabs.apiKey,
})

const EOS_MESSAGE = JSON.stringify({ text: '' })

/**
 * Streams text-to-speech audio for a single utterance to all participants
 * in the given room. Audio chunks arrive as binary WebSocket frames and are
 * forwarded as-is to every connected client.
 *
 * If no ElevenLabs API key is configured, or if the upstream connection
 * fails for any reason, the function resolves silently — the auction
 * continues without voice.
 */
export async function speakToRoom(state: RoomState, text: string): Promise<void> {
    if (!config.elevenlabs.apiKey) {
        return
    }

    return new Promise<void>((resolve) => {
        let settled = false

        const settle = (): void => {
            if (!settled) {
                settled = true
                resolve()
            }
        }

        const ws = new WebSocket(`${ELEVENLABS_WS_URL}?model_id=eleven_turbo_v2`)

        const timeout = setTimeout(() => {
            console.error('[ElevenLabs] Connection timeout')
            ws.terminate()
            settle()
        }, 10_000)

        ws.on('open', () => {
            ws.send(BOS_MESSAGE)
            ws.send(JSON.stringify({ text, try_trigger_generation: true }))
            ws.send(EOS_MESSAGE)
        })

        ws.on('message', (data: WebSocket.RawData) => {
            try {
                if (Buffer.isBuffer(data)) {
                    broadcastBinaryToRoom(state, data)
                    return
                }

                const message = JSON.parse(data.toString()) as Record<string, unknown>

                if (message['audio']) {
                    const audioBuffer = Buffer.from(message['audio'] as string, 'base64')
                    broadcastBinaryToRoom(state, audioBuffer)
                }

                if (message['isFinal']) {
                    clearTimeout(timeout)
                    ws.close()
                    settle()
                }
            } catch (err) {
                console.error('[ElevenLabs] Failed to process message:', err)
            }
        })

        ws.on('error', (err) => {
            console.error('[ElevenLabs] WebSocket error:', err)
            clearTimeout(timeout)
            settle()
        })

        ws.on('close', () => {
            clearTimeout(timeout)
            settle()
        })
    })
}
