import { WebSocketServer, type WebSocket } from 'ws'
import type { IncomingMessage } from 'node:http'
import type { Server } from 'node:http'
import { URL } from 'node:url'
import { verifyToken } from '../auth/jwt'
import { getRoom, getParticipants } from '../auction-rooms/service'
import {
    getOrCreateRoomState,
    getRoomState,
    getAllRooms,
    addParticipant,
    removeParticipant,
    broadcastToRoom,
} from './rooms'
import { validateAndApplyBid, applyAcceptedBid, startAuction } from './auction'
import type { ClientMessage, ConnectedParticipant } from '../types'

const DEFAULT_ITEM = {
    name: 'Mystery Item',
    description: 'A rare and valuable item up for auction.',
}

const DEFAULT_STARTING_PRICE = 0

export function attachWebSocketServer(httpServer: Server): WebSocketServer {
    const wss = new WebSocketServer({ noServer: true })

    httpServer.on('upgrade', (req: IncomingMessage, socket, head) => {
        if (!req.url?.startsWith('/ws')) {
            socket.destroy()
            return
        }

        authenticateUpgrade(req)
            .then((participant) => {
                wss.handleUpgrade(req, socket, head, (ws) => {
                    wss.emit('connection', ws, req, participant)
                })
            })
            .catch(() => {
                socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n')
                socket.destroy()
            })
    })

    wss.on('connection', (ws: WebSocket, _req: IncomingMessage, participant: ConnectedParticipant) => {
        console.log(`[WS] Connected: userId=${participant.userId}`)

        ws.on('message', (raw) => {
            handleMessage(ws, participant, raw.toString()).catch((err) => {
                console.error('[WS] Unhandled error in message handler:', err)
                sendToClient(ws, { type: 'error', message: 'Internal server error' })
            })
        })

        ws.on('close', () => {
            handleDisconnect(ws, participant)
        })

        ws.on('error', (err) => {
            console.error(`[WS] Socket error for userId=${participant.userId}:`, err)
        })
    })

    return wss
}

async function authenticateUpgrade(req: IncomingMessage): Promise<ConnectedParticipant> {
    const parsed = new URL(req.url ?? '', 'http://localhost')
    const token = parsed.searchParams.get('token')

    if (!token) {
        throw new Error('Missing token')
    }

    const payload = await verifyToken(token, 'access')

    // userId is the canonical identity; username is resolved per-room on join
    return { userId: payload.sub, username: payload.sub }
}

async function handleMessage(
    ws: WebSocket,
    participant: ConnectedParticipant,
    raw: string,
): Promise<void> {
    let message: ClientMessage

    try {
        message = JSON.parse(raw) as ClientMessage
    } catch {
        sendToClient(ws, { type: 'error', message: 'Invalid JSON' })
        return
    }

    switch (message.type) {
        case 'join_room':
            await handleJoinRoom(ws, participant, message.roomId)
            break
        case 'leave_room':
            await handleLeaveRoom(ws, message.roomId)
            break
        case 'place_bid':
            await handlePlaceBid(ws, message.roomId, message.amount)
            break
        case 'ping':
            sendToClient(ws, { type: 'pong' })
            break
        default:
            sendToClient(ws, { type: 'error', message: 'Unknown message type' })
    }
}

async function handleJoinRoom(
    ws: WebSocket,
    participant: ConnectedParticipant,
    roomId: string,
): Promise<void> {
    if (!roomId) {
        sendToClient(ws, { type: 'error', message: 'roomId is required' })
        return
    }

    let room
    try {
        room = await getRoom(roomId)
    } catch {
        sendToClient(ws, { type: 'error', message: 'Room not found' })
        return
    }

    // Resolve the participant's screen name from the DB participants table
    let username = participant.userId
    try {
        const dbParticipants = await getParticipants(roomId)
        const record = dbParticipants.find((p) => p.user_id === participant.userId)
        if (record) {
            username = record.screen_name
        }
    } catch (err) {
        console.error('[WS] Could not fetch participant screen name:', err)
    }

    const resolvedParticipant: ConnectedParticipant = { userId: participant.userId, username }

    const state = getOrCreateRoomState(roomId, DEFAULT_ITEM, DEFAULT_STARTING_PRICE)

    addParticipant(state, ws, resolvedParticipant)

    // Trigger in-memory auction start if the DB room is active but memory state is still waiting
    if (room.status === 'active' && state.status === 'waiting') {
        startAuction(state)
    }

    // Send full room snapshot to the newly joined client
    const participantList = Array.from(state.participants.values()).map((p) => ({
        userId: p.userId,
        username: p.username,
    }))

    sendToClient(ws, {
        type: 'room_state',
        participants: participantList,
        currentBid: state.currentBid,
        highestBidder: state.highestBidder
            ? { userId: state.highestBidder.userId, username: state.highestBidder.username }
            : null,
        timeRemaining: state.timeRemaining,
        item: state.item,
        status: state.status,
    })

    // Announce arrival to everyone already in the room
    broadcastToRoom(state, {
        type: 'participant_joined',
        userId: resolvedParticipant.userId,
        username: resolvedParticipant.username,
    })
}

async function handleLeaveRoom(ws: WebSocket, roomId: string): Promise<void> {
    const state = getRoomState(roomId)
    if (!state) return

    const removed = removeParticipant(state, ws)
    if (removed) {
        broadcastToRoom(state, {
            type: 'participant_left',
            userId: removed.userId,
            username: removed.username,
        })
    }
}

async function handlePlaceBid(
    ws: WebSocket,
    roomId: string,
    amount: number,
): Promise<void> {
    if (typeof amount !== 'number' || !isFinite(amount) || amount <= 0) {
        sendToClient(ws, { type: 'bid_rejected', reason: 'Invalid bid amount' })
        return
    }

    const state = getRoomState(roomId)
    if (!state) {
        sendToClient(ws, { type: 'bid_rejected', reason: 'Room not found' })
        return
    }

    const result = validateAndApplyBid(state, ws, amount)

    if (!result.ok) {
        sendToClient(ws, { type: 'bid_rejected', reason: rejectionReasonText(result.reason) })
        return
    }

    await applyAcceptedBid(state, result.bid)
}

function handleDisconnect(ws: WebSocket, participant: ConnectedParticipant): void {
    console.log(`[WS] Disconnected: userId=${participant.userId}`)

    for (const [, state] of getAllRooms()) {
        if (!state.participants.has(ws)) continue

        const removed = removeParticipant(state, ws)
        if (removed) {
            broadcastToRoom(state, {
                type: 'participant_left',
                userId: removed.userId,
                username: removed.username,
            })
        }
        // A client can only be in one room at a time — stop after the first match
        break
    }
}

function rejectionReasonText(reason: string): string {
    switch (reason) {
        case 'auction_not_active':  return 'Auction is not currently active'
        case 'not_a_participant':   return 'You are not a participant in this room'
        case 'bid_too_low':         return 'Bid must exceed current bid plus minimum increment'
        case 'rate_limited':        return 'You are bidding too quickly — wait one second between bids'
        default:                    return 'Bid rejected'
    }
}

function sendToClient(ws: WebSocket, message: object): void {
    if (ws.readyState === ws.OPEN) {
        ws.send(JSON.stringify(message))
    }
}
