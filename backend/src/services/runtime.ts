import { auctionLifecycleManager } from './auctionLifecycleManager'
import { narrationService } from './narrationService'

let initialized = false

export function initializeAuctionRuntime(): void {
    if (initialized) {
        return
    }

    initialized = true
    auctionLifecycleManager.initialize()
    narrationService.initialize()
}
