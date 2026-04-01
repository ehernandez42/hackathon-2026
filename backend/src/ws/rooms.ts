import type WebSocket from 'ws'
import type { RoomState, AuctionItem, ConnectedParticipant } from '../types'
import { config } from '../config'

const rooms = new Map<string, RoomState>()

export function getRoomState(roomId: string): RoomState | undefined {
    return rooms.get(roomId)
}

export function createRoomState(roomId: string, item: AuctionItem, startingPrice: number): RoomState {
    const state: RoomState = {
        id: roomId,
        item,
        participants: new Map(),
        currentBid: startingPrice,
        highestBidder: null,
        startingPrice,
        minIncrement: config.auction.minBidIncrement,
        timeRemaining: config.auction.defaultDurationSeconds,
        status: 'waiting',
        timerInterval: null,
        cleanupTimeout: null,
        lastBidAt: new Map(),
    }

    rooms.set(roomId, state)
    return state
}

export function getOrCreateRoomState(roomId: string, item: AuctionItem, startingPrice: number): RoomState {
    return rooms.get(roomId) ?? createRoomState(roomId, item, startingPrice)
}

export function addParticipant(
    state: RoomState,
    ws: WebSocket,
    participant: ConnectedParticipant,
): void {
    state.participants.set(ws, participant)
    cancelCleanup(state)
}

export function removeParticipant(state: RoomState, ws: WebSocket): ConnectedParticipant | undefined {
    const participant = state.participants.get(ws)
    state.participants.delete(ws)

    if (state.participants.size === 0 && state.status !== 'active') {
        scheduleCleanup(state)
    }

    return participant
}

export function broadcastToRoom(state: RoomState, message: object): void {
    const payload = JSON.stringify(message)
    for (const [ws] of state.participants) {
        if (ws.readyState === ws.OPEN) {
            ws.send(payload)
        }
    }
}

export function broadcastBinaryToRoom(state: RoomState, data: Buffer): void {
    for (const [ws] of state.participants) {
        if (ws.readyState === ws.OPEN) {
            ws.send(data)
        }
    }
}

export function getAllRooms(): Map<string, RoomState> {
    return rooms
}

export function deleteRoomState(roomId: string): void {
    const state = rooms.get(roomId)
    if (state) {
        clearTimers(state)
        rooms.delete(roomId)
    }
}

function clearTimers(state: RoomState): void {
    if (state.timerInterval) {
        clearInterval(state.timerInterval)
        state.timerInterval = null
    }
    cancelCleanup(state)
}

function scheduleCleanup(state: RoomState): void {
    cancelCleanup(state)
    state.cleanupTimeout = setTimeout(() => {
        deleteRoomState(state.id)
    }, 5 * 60 * 1000)
}

function cancelCleanup(state: RoomState): void {
    if (state.cleanupTimeout) {
        clearTimeout(state.cleanupTimeout)
        state.cleanupTimeout = null
    }
}
