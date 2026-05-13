import { appDb } from '../db/index'
import { auctionEventBus } from './auctionEventBus'
import { closeRoom } from './biddingService'
import { config } from '../config'

interface RoomTimers {
    closeTimer: ReturnType<typeof setTimeout> | null
    goingOnceTimer: ReturnType<typeof setTimeout> | null
    goingTwiceTimer: ReturnType<typeof setTimeout> | null
}

class AuctionLifecycleManager {
    private readonly timers = new Map<string, RoomTimers>()
    private initialized = false

    initialize(): void {
        if (this.initialized) {
            return
        }

        this.initialized = true

        auctionEventBus.subscribe(async (event) => {
            switch (event.type) {
                case 'auction:started':
                    this.schedule(event.roomId, event.endTime)
                    break
                case 'bid:placed':
                    this.schedule(event.roomId, event.endTime)
                    break
                case 'auction:extended':
                    this.schedule(event.roomId, event.newEndTime)
                    break
                case 'auction:closed':
                    this.clear(event.roomId)
                    break
            }
        })

        void this.restoreActiveRooms()
    }

    private async restoreActiveRooms(): Promise<void> {
        const rooms = await appDb
            .selectFrom('rooms')
            .select(['id', 'end_time'])
            .where('status', '=', 'active')
            .where('end_time', 'is not', null)
            .execute()

        for (const room of rooms) {
            if (!room.end_time) {
                continue
            }

            this.schedule(room.id, room.end_time)
        }
    }

    private schedule(roomId: string, endTime: Date): void {
        this.clear(roomId)

        const now = Date.now()
        const endAt = endTime.getTime()

        const scheduleRelative = (secondsRemaining: number, fn: () => void): ReturnType<typeof setTimeout> | null => {
            const runAt = endAt - (secondsRemaining * 1000)
            const delay = runAt - now
            if (delay <= 0) {
                return null
            }
            return setTimeout(fn, delay)
        }

        const closeTimer = setTimeout(() => {
            void closeRoom(roomId)
        }, Math.max(endAt - now, 0))

        const goingOnceTimer = scheduleRelative(config.auctionRuntime.goingOnceAtSeconds, () => {
            void this.emitWarning(roomId, 'auction:going_once')
        })

        const goingTwiceTimer = scheduleRelative(config.auctionRuntime.goingTwiceAtSeconds, () => {
            void this.emitWarning(roomId, 'auction:going_twice')
        })

        this.timers.set(roomId, { closeTimer, goingOnceTimer, goingTwiceTimer })
    }

    private async emitWarning(roomId: string, type: 'auction:going_once' | 'auction:going_twice'): Promise<void> {
        const room = await appDb
            .selectFrom('rooms')
            .select(['current_price_cents', 'state_version'])
            .where('id', '=', roomId)
            .where('status', '=', 'active')
            .executeTakeFirst()

        if (!room) {
            return
        }

        const leadingBidder = await appDb
            .selectFrom('bids')
            .innerJoin('participants', 'participants.id', 'bids.participant_id')
            .select(['participants.screen_name as screen_name'])
            .where('bids.room_id', '=', roomId)
            .where('bids.status', '=', 'valid')
            .orderBy('bids.amount_cents', 'desc')
            .orderBy('bids.created_at', 'desc')
            .executeTakeFirst()

        auctionEventBus.emit({
            type,
            roomId,
            currentPriceCents: room.current_price_cents,
            leadingBidder: leadingBidder?.screen_name ?? null,
            stateVersion: room.state_version,
        })
    }

    private clear(roomId: string): void {
        const timers = this.timers.get(roomId)
        if (!timers) {
            return
        }

        if (timers.closeTimer) {
            clearTimeout(timers.closeTimer)
        }
        if (timers.goingOnceTimer) {
            clearTimeout(timers.goingOnceTimer)
        }
        if (timers.goingTwiceTimer) {
            clearTimeout(timers.goingTwiceTimer)
        }

        this.timers.delete(roomId)
    }
}

export const auctionLifecycleManager = new AuctionLifecycleManager()
