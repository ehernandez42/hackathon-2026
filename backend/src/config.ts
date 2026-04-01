import * as dotenv from 'dotenv'

dotenv.config()

function requireEnv(name: string): string {
    const value = process.env[name]
    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`)
    }
    return value
}

export const config = {
    port: Number(process.env.PORT ?? 3000),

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

    auction: {
        defaultDurationSeconds: Number(process.env.DEFAULT_AUCTION_DURATION ?? 120),
        minBidIncrement: Number(process.env.MIN_BID_INCREMENT ?? 5),
        antiSnipeSeconds: Number(process.env.ANTI_SNIPE_SECONDS ?? 15),
    },

    frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',

    allowedOrigins: (process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173')
        .split(',')
        .map((o) => o.trim()),

    nodeEnv: process.env.NODE_ENV ?? 'development',
} as const

export const isProduction = config.nodeEnv === 'production'
