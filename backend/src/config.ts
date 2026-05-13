import * as dotenv from 'dotenv'

dotenv.config()

function normalizePathPrefix(value: string | undefined): string {
    const trimmed = value?.trim() ?? ''

    if (!trimmed || trimmed === '/') {
        return ''
    }

    return `/${trimmed.replace(/^\/+|\/+$/g, '')}`
}

function normalizeOptionalEnv(value: string | undefined): string | null {
    const trimmed = value?.trim() ?? ''
    return trimmed ? trimmed : null
}

function parseTrustProxy(value: string | undefined, nodeEnv: string): boolean | number | string {
    const trimmed = value?.trim()

    if (!trimmed) {
        return nodeEnv === 'production' ? 1 : false
    }

    const lower = trimmed.toLowerCase()

    if (lower === 'true') {
        return true
    }

    if (lower === 'false') {
        return false
    }

    const asNumber = Number(trimmed)
    if (Number.isInteger(asNumber) && asNumber >= 0) {
        return asNumber
    }

    return trimmed
}

function requireEnv(name: string): string {
    const value = process.env[name]
    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`)
    }
    return value
}

const port = Number(process.env.PORT ?? 3000)
const apiBasePath = normalizePathPrefix(process.env.API_BASE_PATH)
const nodeEnv = process.env.NODE_ENV ?? 'development'

export const config = {
    port,
    apiBasePath,
    trustProxy: parseTrustProxy(process.env.TRUST_PROXY, nodeEnv),

    db: {
        host: requireEnv('DB_HOST'),
        port: Number(process.env.DB_PORT ?? 5432),
        name: requireEnv('DB_NAME'),
        user: requireEnv('DB_USER'),
        password: requireEnv('DB_PASSWORD'),
    },

    jwt: {
        accessSecret: requireEnv('ACCESS_TOKEN_SECRET'),
        refreshSecret: requireEnv('REFRESH_TOKEN_SECRET'),
        accessExpirySeconds: 15 * 60,           // 15 minutes
        refreshExpirySeconds: 7 * 24 * 60 * 60, // 7 days
    },

    email: {
        host: process.env.SMTP_HOST ?? 'localhost',
        port: Number(process.env.SMTP_PORT ?? 587),
        user: process.env.SMTP_USER ?? '',
        password: process.env.SMTP_PASSWORD ?? '',
        from: process.env.EMAIL_FROM ?? 'no-reply@example.com',
    },

    elevenlabs: {
        apiKey: process.env.ELEVENLABS_API_KEY ?? '',
        voiceId: process.env.ELEVENLABS_VOICE_ID ?? '21m00Tcm4TlvDq8ikWAM',
    },

    kokoro: {
        baseUrl: normalizeOptionalEnv(process.env.KOKORO_BASE_URL),
        apiKey: normalizeOptionalEnv(process.env.KOKORO_API_KEY),
        synthesizePath: process.env.KOKORO_SYNTHESIZE_PATH ?? '/v1/audio/speech',
    },

    auction: {
        defaultDurationSeconds: Number(process.env.DEFAULT_AUCTION_DURATION ?? 120),
        minBidIncrement: Number(process.env.MIN_BID_INCREMENT ?? 5),
        antiSnipeSeconds: Number(process.env.ANTI_SNIPE_SECONDS ?? 15),
    },

    auctionRuntime: {
        minBidIncrementCents: Number(process.env.MIN_BID_INCREMENT_CENTS ?? (Number(process.env.MIN_BID_INCREMENT ?? 5) * 100)),
        antiSnipeWindowSeconds: Number(process.env.ANTI_SNIPE_WINDOW_SECONDS ?? 30),
        antiSnipeExtensionSeconds: Number(process.env.ANTI_SNIPE_EXTENSION_SECONDS ?? 30),
        goingOnceAtSeconds: Number(process.env.GOING_ONCE_AT_SECONDS ?? 30),
        goingTwiceAtSeconds: Number(process.env.GOING_TWICE_AT_SECONDS ?? 15),
        narratorDebounceMs: Number(process.env.NARRATOR_DEBOUNCE_MS ?? 2000),
        narratorMaxContextBids: Number(process.env.NARRATOR_MAX_CONTEXT_BIDS ?? 8),
        narratorMaxRecentTranscript: Number(process.env.NARRATOR_MAX_RECENT_TRANSCRIPT ?? 8),
        bidRateLimitPerSecond: Number(process.env.BID_RATE_LIMIT_PER_SECOND ?? 1),
        narratorProvider: normalizeOptionalEnv(process.env.NARRATOR_PROVIDER),
        narratorApiKey: normalizeOptionalEnv(process.env.NARRATOR_API_KEY ?? process.env.OPENAI_API_KEY),
        narratorModel: process.env.NARRATOR_MODEL ?? 'gpt-5-mini',
        narratorTimeoutMs: Number(process.env.NARRATOR_TIMEOUT_MS ?? 8000),
        ttsProvider: (normalizeOptionalEnv(process.env.TTS_PROVIDER) ?? 'kokoro').toLowerCase(),
        ttsVoiceId: process.env.TTS_VOICE_ID ?? process.env.ELEVENLABS_VOICE_ID ?? '21m00Tcm4TlvDq8ikWAM',
        ttsModel: process.env.TTS_MODEL ?? 'eleven_turbo_v2',
        transcriptAudioBaseUrl: process.env.TRANSCRIPT_AUDIO_BASE_URL ?? `http://localhost:${port}${apiBasePath}/static/audio`,
    },

    frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',

    allowedOrigins: (process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173')
        .split(',')
        .map((o) => o.trim()),

    nodeEnv,
} as const

export const isProduction = config.nodeEnv === 'production'
