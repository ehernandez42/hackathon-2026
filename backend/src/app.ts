import express, { type Request, type Response, type NextFunction } from 'express'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { config } from './config'
import { authRouter } from './auth/routes'

const app = express()

// Security headers
app.use(helmet())

// CORS — manual implementation to avoid an extra dependency
app.use((req: Request, res: Response, next: NextFunction): void => {
    const origin = req.headers.origin

    if (origin && config.allowedOrigins.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin)
        res.setHeader('Access-Control-Allow-Credentials', 'true')
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS')
        res.setHeader(
            'Access-Control-Allow-Headers',
            'Content-Type,Authorization',
        )
        res.setHeader('Vary', 'Origin')
    }

    if (req.method === 'OPTIONS') {
        res.sendStatus(204)
        return
    }

    next()
})

// Body parsing
app.use(express.json())
app.use(cookieParser())

// Health check
app.get('/health', (_req: Request, res: Response): void => {
    res.json({ status: 'ok' })
})

// Auth routes
app.use('/auth', authRouter)

// 404 handler
app.use((_req: Request, res: Response): void => {
    res.status(404).json({ error: 'Not found' })
})

// Global error handler
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction): void => {
    console.error('Unhandled error:', err)
    res.status(500).json({ error: 'Internal server error' })
})

export { app }
