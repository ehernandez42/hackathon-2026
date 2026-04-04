import type WebSocket from 'ws'
import type { ConnectedParticipant, RoomSubscription } from '../types'

const subscriptions = new Map<string, RoomSubscription>()

export function subscribeToRoom(roomId: string, ws: WebSocket, participant: ConnectedParticipant): void {
    const room = subscriptions.get(roomId) ?? { sockets: new Map() }
    room.sockets.set(ws, participant)
    subscriptions.set(roomId, room)
}

export function unsubscribeFromRoom(roomId: string, ws: WebSocket): ConnectedParticipant | undefined {
    const room = subscriptions.get(roomId)
    if (!room) {
        return undefined
    }

    const participant = room.sockets.get(ws)
    room.sockets.delete(ws)

    if (room.sockets.size === 0) {
        subscriptions.delete(roomId)
    }

    return participant
}

export function unsubscribeSocket(ws: WebSocket): Array<{ roomId: string; participant: ConnectedParticipant }> {
    const removals: Array<{ roomId: string; participant: ConnectedParticipant }> = []

    for (const [roomId, room] of subscriptions) {
        const participant = room.sockets.get(ws)
        if (!participant) {
            continue
        }

        room.sockets.delete(ws)
        removals.push({ roomId, participant })

        if (room.sockets.size === 0) {
            subscriptions.delete(roomId)
        }
    }

    return removals
}

export function listRoomParticipants(roomId: string): Array<{ userId: string; username: string }> {
    const room = subscriptions.get(roomId)
    if (!room) {
        return []
    }

    return Array.from(room.sockets.values()).map((participant) => ({
        userId: participant.userId,
        username: participant.username,
    }))
}

export function sendToRoom(roomId: string, message: object): void {
    const room = subscriptions.get(roomId)
    if (!room) {
        return
    }

    const payload = JSON.stringify(message)
    for (const [ws] of room.sockets) {
        if (ws.readyState === ws.OPEN) {
            ws.send(payload)
        }
    }
}
