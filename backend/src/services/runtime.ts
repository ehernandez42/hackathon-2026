import { auctionLifecycleManager } from './auctionLifecycleManager'
import { narratorService } from './narratorService'
import { ttsService } from './ttsService'

let initialized = false

export function initializeAuctionRuntime(): void {
    if (initialized) {
        return
    }

    initialized = true
    auctionLifecycleManager.initialize()
    narratorService.initialize()
    ttsService.initialize()
}
