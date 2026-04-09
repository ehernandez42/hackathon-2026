import type WebSocket from 'ws'
import type { ConnectedParticipant, RoomSubscription } from '../types'

const subscriptions = new Map<string, RoomSubscription>()

export function subscribeToRoom(
    roomId: string,
    ws: WebSocket,
    participant: ConnectedParticipant,
): { joinedUser: boolean } {
    const room = subscriptions.get(roomId) ?? { sockets: new Map() }
    const joinedUser = !Array.from(room.sockets.values()).some((entry) => entry.userId === participant.userId)

    room.sockets.set(ws, participant)
    subscriptions.set(roomId, room)

    return { joinedUser }
}

export function unsubscribeFromRoom(
    roomId: string,
    ws: WebSocket,
): { participant: ConnectedParticipant | undefined; removedLastSocketForUser: boolean } {
    const room = subscriptions.get(roomId)
    if (!room) {
        return { participant: undefined, removedLastSocketForUser: false }
    }

    const participant = room.sockets.get(ws)
    room.sockets.delete(ws)

    if (room.sockets.size === 0) {
        subscriptions.delete(roomId)
        return { participant, removedLastSocketForUser: Boolean(participant) }
    }

    const removedLastSocketForUser = participant
        ? !Array.from(room.sockets.values()).some((entry) => entry.userId === participant.userId)
        : false

    return { participant, removedLastSocketForUser }
}

export function unsubscribeSocket(
    ws: WebSocket,
): Array<{ roomId: string; participant: ConnectedParticipant; removedLastSocketForUser: boolean }> {
    const removals: Array<{ roomId: string; participant: ConnectedParticipant; removedLastSocketForUser: boolean }> = []

    for (const [roomId, room] of subscriptions) {
        const participant = room.sockets.get(ws)
        if (!participant) {
            continue
        }

        room.sockets.delete(ws)
        const removedLastSocketForUser = !Array.from(room.sockets.values()).some((entry) => entry.userId === participant.userId)
        removals.push({ roomId, participant, removedLastSocketForUser })

        if (room.sockets.size === 0) {
            subscriptions.delete(roomId)
        }
    }

    return removals
}

export function unsubscribeParticipantFromRoom(roomId: string, userId: string): ConnectedParticipant[] {
    const room = subscriptions.get(roomId)
    if (!room) {
        return []
    }

    const removals: ConnectedParticipant[] = []

    for (const [ws, participant] of room.sockets) {
        if (participant.userId !== userId) {
            continue
        }

        room.sockets.delete(ws)
        removals.push(participant)
    }

    if (room.sockets.size === 0) {
        subscriptions.delete(roomId)
    }

    return removals
}

export function listRoomParticipants(roomId: string): Array<{ userId: string; username: string }> {
    const room = subscriptions.get(roomId)
    if (!room) {
        return []
    }

    return Array.from(
        new Map(
            Array.from(room.sockets.values()).map((participant) => [
                participant.userId,
                { userId: participant.userId, username: participant.username },
            ]),
        ).values(),
    )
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

export function sendBinaryToRoom(roomId: string, payload: Buffer): void {
    const room = subscriptions.get(roomId)
    if (!room) {
        return
    }

    for (const [ws] of room.sockets) {
        if (ws.readyState === ws.OPEN) {
            ws.send(payload, { binary: true })
        }
    }
}
