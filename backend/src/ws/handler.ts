import { WebSocketServer, type WebSocket } from 'ws'
import type { IncomingMessage, Server } from 'node:http'
import { URL } from 'node:url'
import { verifyToken } from '../auth/jwt'
import { getParticipants } from '../auction-rooms/service'
import type {
    ClientMessage,
    ConnectedParticipant,
    BidRejectedMessage,
} from '../types'
import { listTranscriptEntries } from '../services/transcriptService'
import { getAuctionState, placeBid } from '../services/biddingService'
import { listRoomParticipants, sendToRoom, subscribeToRoom, unsubscribeFromRoom, unsubscribeSocket } from './rooms'
import { decimalStringToCents, formatCents } from '../services/currency'
import { auctionEventBus } from '../services/auctionEventBus'
import { appDb } from '../db/index'
import { toTranscriptPayload } from '../types'
import { config } from '../config'

let bridgeInitialized = false

export function attachWebSocketServer(httpServer: Server): WebSocketServer {
    initializeWebSocketEventBridge()

    const wss = new WebSocketServer({ noServer: true })
    const websocketPath = `${config.apiBasePath}/ws` || '/ws'

    httpServer.on('upgrade', (req: IncomingMessage, socket, head) => {
        if (!req.url?.startsWith(websocketPath)) {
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
        ws.on('message', (raw) => {
            handleMessage(ws, participant, raw.toString()).catch((err) => {
                console.error('[WS] Unhandled error in message handler:', err)
                sendToClient(ws, { type: 'error', message: 'Internal server error' })
            })
        })

        ws.on('close', () => {
            handleDisconnect(ws)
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
    return { userId: payload.sub, username: payload.sub }
}

async function handleMessage(ws: WebSocket, participant: ConnectedParticipant, raw: string): Promise<void> {
    let message: ClientMessage

    try {
        message = JSON.parse(raw) as ClientMessage
    } catch {
        sendToClient(ws, { type: 'error', message: 'Invalid JSON' })
        return
    }

    switch (message.type) {
        case 'join_room':
        case 'auction:subscribe':
            await handleSubscribe(ws, participant, message.roomId)
            break
        case 'leave_room':
        case 'auction:unsubscribe':
            handleUnsubscribe(ws, message.roomId)
            break
        case 'place_bid':
            await handlePlaceBid(ws, participant, message.roomId, Math.round(message.amount * 100))
            break
        case 'bid:place':
            await handlePlaceBid(ws, participant, message.roomId, message.amountCents)
            break
        case 'ping':
            sendToClient(ws, { type: 'pong' })
            break
        default:
            sendToClient(ws, { type: 'error', message: 'Unknown message type' })
    }
}

async function handleSubscribe(ws: WebSocket, participant: ConnectedParticipant, roomId: string): Promise<void> {
    if (!roomId) {
        sendToClient(ws, { type: 'error', message: 'roomId is required' })
        return
    }

    const auctionState = await getAuctionState(roomId)
    if (!auctionState) {
        sendToClient(ws, { type: 'error', message: 'Room not found' })
        return
    }

    let username = participant.username
    const dbParticipants = await getParticipants(roomId)
    const record = dbParticipants.find((entry) => entry.user_id === participant.userId)
    if (record) {
        username = record.screen_name
    }

    const resolvedParticipant: ConnectedParticipant = { userId: participant.userId, username }
    subscribeToRoom(roomId, ws, resolvedParticipant)

    const transcript = await listTranscriptEntries(roomId, 25)

    sendToClient(ws, {
        type: 'auction:state',
        room: {
            id: auctionState.room.id,
            title: auctionState.room.title,
            description: auctionState.room.description,
            status: auctionState.room.status,
            startingPriceCents: auctionState.room.starting_price_cents,
            currentPriceCents: auctionState.room.current_price_cents,
            bidCount: auctionState.room.bid_count,
            endTime: auctionState.room.end_time ? auctionState.room.end_time.toISOString() : null,
        },
        leadingBidder: auctionState.leadingBidder,
        participants: listRoomParticipants(roomId),
        transcript: transcript.map(toTranscriptPayload),
    })

    sendToRoom(roomId, {
        type: 'participant_joined',
        userId: resolvedParticipant.userId,
        username: resolvedParticipant.username,
    })
}

function handleUnsubscribe(ws: WebSocket, roomId: string): void {
    const removed = unsubscribeFromRoom(roomId, ws)
    if (!removed) {
        return
    }

    sendToRoom(roomId, {
        type: 'participant_left',
        userId: removed.userId,
        username: removed.username,
    })
}

async function handlePlaceBid(
    ws: WebSocket,
    participant: ConnectedParticipant,
    roomId: string,
    amountCents: number,
): Promise<void> {
    if (!Number.isInteger(amountCents) || amountCents <= 0) {
        sendRejected(ws, roomId, 'Invalid bid amount')
        return
    }

    const result = await placeBid({
        roomId,
        userId: participant.userId,
        amountCents,
        source: 'typed',
    })

    if (!result.success) {
        sendRejected(ws, roomId, rejectionReasonText(result.reason))
        return
    }

    sendToClient(ws, {
        type: 'bid:accepted',
        roomId,
        bid: {
            id: result.bid.id,
            userId: result.bid.userId,
            displayName: result.bid.displayName,
            amountCents: result.bid.amountCents,
            createdAt: result.bid.createdAt.toISOString(),
        },
        room: {
            currentPriceCents: result.room.currentPriceCents,
            bidCount: result.room.bidCount,
            endTime: result.room.endTime.toISOString(),
            status: result.room.status,
        },
    })
}

function handleDisconnect(ws: WebSocket): void {
    for (const removal of unsubscribeSocket(ws)) {
        sendToRoom(removal.roomId, {
            type: 'participant_left',
            userId: removal.participant.userId,
            username: removal.participant.username,
        })
    }
}

function rejectionReasonText(reason: string): string {
    switch (reason) {
        case 'room_not_found':
            return 'Room not found'
        case 'auction_not_active':
            return 'Auction is not currently active'
        case 'auction_expired':
            return 'Auction has expired'
        case 'not_a_participant':
            return 'You are not a participant in this room'
        case 'bid_too_low':
            return 'Bid must exceed current bid plus minimum increment'
        case 'already_highest':
            return 'You are already the highest bidder'
        case 'rate_limited':
            return 'You are bidding too quickly'
        default:
            return 'Bid rejected'
    }
}

function sendRejected(ws: WebSocket, roomId: string, reason: string): void {
    const message: BidRejectedMessage = {
        type: 'bid:rejected',
        roomId,
        reason,
    }
    sendToClient(ws, message)
}

function sendToClient(ws: WebSocket, message: object): void {
    if (ws.readyState === ws.OPEN) {
        ws.send(JSON.stringify(message))
    }
}

function initializeWebSocketEventBridge(): void {
    if (bridgeInitialized) {
        return
    }

    bridgeInitialized = true

    auctionEventBus.subscribe(async (event) => {
        switch (event.type) {
            case 'bid:placed':
                sendToRoom(event.roomId, {
                    type: 'auction:update',
                    roomId: event.roomId,
                    currentPriceCents: event.amountCents,
                    bidCount: event.bidCount,
                    endTime: event.endTime.toISOString(),
                    leadingBidder: {
                        userId: event.userId,
                        displayName: event.displayName,
                    },
                })
                break
            case 'auction:closed':
                sendToRoom(event.roomId, {
                    type: 'auction:closed',
                    roomId: event.roomId,
                    winner: event.winnerDisplayName || event.winnerUserId
                        ? { userId: event.winnerUserId, displayName: event.winnerDisplayName }
                        : null,
                    finalPriceCents: event.finalPriceCents,
                })
                break
            case 'narration:audio_ready': {
                const entry = await appDb
                    .selectFrom('auction_transcript_entries')
                    .selectAll()
                    .where('id', '=', event.transcriptEntryId)
                    .executeTakeFirst()

                if (!entry) {
                    return
                }

                sendToRoom(event.roomId, {
                    type: 'auction:narration',
                    roomId: event.roomId,
                    entry: toTranscriptPayload(entry),
                })
                break
            }
            case 'bid:rejected':
                break
            case 'auction:started':
            case 'auction:extended':
            case 'auction:going_once':
            case 'auction:going_twice':
            case 'narration:ready':
                break
        }
    })
}
