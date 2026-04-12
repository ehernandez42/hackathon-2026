import express, { type Request, type Response, type NextFunction } from 'express'
import path from 'node:path'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import swaggerUi from 'swagger-ui-express'
import { config } from './config'
import { authRouter } from './auth/routes'
import { auctionRoomRouter } from './auction-rooms/routes'
import { sellerApplicationRouter } from './seller-applications/routes'
import { swaggerDocument } from './swagger'

const app = express()
const apiBasePath = config.apiBasePath

function withApiBasePath(route: string): string {
    return `${apiBasePath}${route}` || route
}

app.set('trust proxy', config.trustProxy)

// Security headers — relax CSP for the /api-docs route so Swagger UI can load
// its inline scripts; all other routes use the default strict policy.
app.use(withApiBasePath('/api-docs'), helmet({ contentSecurityPolicy: false }))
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
app.use(withApiBasePath('/static/audio'), (_req: Request, res: Response, next: NextFunction): void => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
    next()
}, express.static(path.join(process.cwd(), 'generated', 'audio')))

// Health check
app.get(withApiBasePath('/health'), (_req: Request, res: Response): void => {
    res.json({ status: 'ok' })
})

// API docs
app.use(withApiBasePath('/api-docs'), swaggerUi.serve, swaggerUi.setup(swaggerDocument))

// Auth routes
app.use(withApiBasePath('/auth'), authRouter)

// Seller application routes
app.use(withApiBasePath('/seller-applications'), sellerApplicationRouter)

// Auction room routes
app.use(withApiBasePath('/rooms'), auctionRoomRouter)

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
