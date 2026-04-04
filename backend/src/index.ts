import { app } from './app'
import { config } from './config'
import { attachWebSocketServer } from './ws/handler'
import { initializeAuctionRuntime } from './services/runtime'

process.on('uncaughtException', (err) => {
    console.error('Uncaught exception:', err)
    process.exit(1)
})

process.on('unhandledRejection', (reason) => {
    console.error('Unhandled rejection:', reason)
    process.exit(1)
})

const server = app.listen(config.port, () => {
    console.log(`Server running on port ${config.port} [${config.nodeEnv}]`)
})

initializeAuctionRuntime()
attachWebSocketServer(server)

const shutdown = (): void => {
    console.log('Shutting down gracefully...')
    server.close(() => {
        console.log('Server closed')
        process.exit(0)
    })
}

process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
