# Hackathon 2026 Auction Runtime

This branch documents the move from a single ElevenLabs text-to-speech implementation toward a provider-based narration audio pipeline, with Kokoro as the default TTS provider.

## Feature branch: Kokoro narration audio integration

The goal of this branch is to make auction narration audio cheaper, easier to run locally, and less tightly coupled to ElevenLabs. The existing ElevenLabs implementation remains available as a fallback/provider option, but narration generation is now routed through a small provider interface so the runtime can choose Kokoro or ElevenLabs from configuration.

### What is changing

- Adds a `NarrationAudioProvider` abstraction for TTS providers.
- Adds a Kokoro provider in `backend/src/services/kokoro.ts`.
- Wraps the existing ElevenLabs code in `ElevenLabsNarrationProvider`.
- Defaults `TTS_PROVIDER` to `kokoro` instead of requiring ElevenLabs.
- Stores generated narration audio through `UploadAudioService` / UploadThing.
- Emits richer WebSocket messages for narration lifecycle events:
  - `narration_ready`
  - `narration_audio_ready`
  - `narration_audio`
  - `room_audio`
  - `narration_cancel`
- Tracks `stateVersion`, priority, reason, voice, and speed so stale narration can be cancelled or ignored by clients.

## Kokoro vs. current ElevenLabs implementation

### Previous ElevenLabs path

The previous implementation called ElevenLabs directly from `backend/src/services/elevenlabs.ts`:

1. Auction event creates narration text.
2. Backend sends text to ElevenLabs `/v1/text-to-speech/:voiceId`.
3. ElevenLabs returns MP3 bytes.
4. Backend uploads/publishes the generated clip.
5. Frontend receives an audio URL over WebSocket and plays it.

That path works, but it couples narration audio to one paid external provider and one API shape.

### New provider-based path

This branch moves narration synthesis behind `NarrationAudioProvider`:

```ts
interface NarrationAudioProvider {
  synthesize(input: {
    text: string
    voice: string
    speed: number
  }): Promise<{
    audioBuffer: Buffer | null
    contentType: string
    provider: string
    generatedAt: string
  }>
}
```

`backend/src/services/narrationService.ts` now selects the provider using `TTS_PROVIDER`:

- `TTS_PROVIDER=kokoro` uses `KokoroNarrationProvider`.
- `TTS_PROVIDER=elevenlabs` uses `ElevenLabsNarrationProvider`.

Kokoro is the default for this branch.

## Environment variables

### Kokoro

```bash
TTS_PROVIDER=kokoro
KOKORO_BASE_URL=http://localhost:8880
KOKORO_SYNTHESIZE_PATH=/v1/audio/speech
KOKORO_API_KEY=
TTS_VOICE_ID=af_heart
```

Notes:

- `KOKORO_BASE_URL` is required for Kokoro audio generation.
- If `KOKORO_BASE_URL` is missing, narration text is still created, but audio generation is skipped.
- `KOKORO_API_KEY` is optional and only used if the Kokoro service requires bearer auth.
- Kokoro responses are treated as WAV by default unless the response returns another `content-type`.

### ElevenLabs fallback

```bash
TTS_PROVIDER=elevenlabs
ELEVENLABS_API_KEY=your_api_key
ELEVENLABS_VOICE_ID=21m00Tcm4TlvDq8ikWAM
TTS_MODEL=eleven_turbo_v2
```

Notes:

- ElevenLabs remains supported for comparison and fallback.
- `TTS_MODEL` is still used by the ElevenLabs request body.
- `TTS_VOICE_ID` is used in narration metadata; `ELEVENLABS_VOICE_ID` is used by the ElevenLabs API request.

### Audio upload and playback

Generated audio clips are uploaded through UploadThing:

```bash
UPLOADTHING_TOKEN=...
```

The returned UploadThing URL is stored on the transcript entry and broadcast to clients over WebSocket.

## Runtime narration flow

1. Auction lifecycle emits events such as auction started, bid placed, going once, going twice, or auction closed.
2. `narrationPlanner` converts the event into short auctioneer text with a priority and reason.
3. `narrationService` writes the text transcript entry immediately.
4. Clients receive `narration_ready` so text can appear before audio is finished.
5. The configured TTS provider generates audio asynchronously.
6. Audio is uploaded and stored on the transcript entry.
7. Clients receive `narration_audio_ready`, `narration_audio`, and `room_audio` messages with the audio URL.
8. Frontend audio queue deduplicates clips, respects priority, and ignores stale state versions.

## Why this branch matters

Kokoro lets us run narration without depending on ElevenLabs for every generated clip. The provider abstraction also means future TTS providers can be added without rewriting the auction narration flow, transcript storage, or frontend audio queue.

The intended end state is:

- Kokoro is the default local/dev narration engine.
- ElevenLabs remains available behind configuration.
- The rest of the app only depends on `NarrationAudioProvider`, not a specific vendor SDK/API.
