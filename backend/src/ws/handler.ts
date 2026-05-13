import { WebSocketServer, type RawData, type WebSocket } from 'ws'
import type { IncomingMessage, Server } from 'node:http'
import { URL } from 'node:url'
import { config } from '../config'
import { verifyToken } from '../auth/jwt'
import { appDb } from '../db/index'
import { getAuctionState, placeBid } from '../services/biddingService'
import { auctionEventBus } from '../services/auctionEventBus'
import { listTranscriptEntries } from '../services/transcriptService'
import { joinRoom, leaveRoom, AlreadyJoinedError, getParticipant } from '../auction-rooms/service'
import type { AuctionTranscriptEntry } from '../db/types'
import type {
    AuctionEndMessage,
    AuctionItem,
    AuctionStateMessage,
    ClientMessage,
    ConnectedParticipant,
    NarrationAudioMessage,
    NarrationAudioReadyMessage,
    NarrationCancelMessage,
    NarrationReadyMessage,
    RoomAudioMessage,
    RoomStateMessage,
} from '../types'
import { listRoomParticipants, sendToRoom, subscribeToRoom, unsubscribeFromRoom, unsubscribeSocket } from './rooms'

let bridgeInitialized = false
let countdownsInitialized = false

const roomCountdowns = new Map<string, { endTime: Date; timer: ReturnType<typeof setInterval>; lastTick: number | null }>()
const webSocketPath = `${config.apiBasePath}/ws` || '/ws'

export function attachWebSocketServer(httpServer: Server): WebSocketServer {
    initializeWebSocketEventBridge()

    const wss = new WebSocketServer({ noServer: true })

    httpServer.on('upgrade', (req: IncomingMessage, socket, head) => {
        const parsed = new URL(req.url ?? '', 'http://localhost')

        if (parsed.pathname !== webSocketPath) {
            socket.destroy()
            return
        }

        authenticateUpgrade(parsed)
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
        ws.on('message', (raw: RawData, isBinary: boolean) => {
            if (isBinary) {
                return
            }

            handleMessage(ws, participant, raw.toString()).catch((err) => {
                console.error('[WS] Unhandled error in message handler:', err)
                sendToClient(ws, { type: 'error', message: 'Internal server error' })
            })
        })

        ws.on('close', () => {
            void handleDisconnect(ws)
        })

        ws.on('error', (err) => {
            console.error(`[WS] Socket error for userId=${participant.userId}:`, err)
        })
    })

    return wss
}

async function authenticateUpgrade(parsedUrl: URL): Promise<ConnectedParticipant> {
    const token = parsedUrl.searchParams.get('token')

    if (!token) {
        throw new Error('Missing token')
    }

    const payload = await verifyToken(token, 'access')
    const user = await appDb
        .selectFrom('users')
        .select(['id', 'name'])
        .where('id', '=', payload.sub)
        .executeTakeFirst()

    if (!user) {
        throw new Error('User not found')
    }

    return { userId: user.id, username: user.name }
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
            await handleJoinRoom(ws, participant, message.roomId)
            break
        case 'leave_room':
            await handleLeaveRoom(ws, participant.userId, message.roomId)
            break
        case 'place_bid':
            await handlePlaceBid(ws, participant, message.roomId, message.amount)
            break
        case 'ping':
            sendToClient(ws, { type: 'pong' })
            break
        default:
            sendToClient(ws, { type: 'error', message: 'Unknown message type' })
    }
}

async function handleJoinRoom(ws: WebSocket, participant: ConnectedParticipant, roomId: string): Promise<void> {
    if (!roomId) {
        sendToClient(ws, { type: 'error', message: 'roomId is required' })
        return
    }

    const roomState = await getAuctionState(roomId)
    if (!roomState) {
        sendToClient(ws, { type: 'error', message: 'Room not found' })
        return
    }

    const resolvedParticipant = roomState.room.status === 'closed'
        ? participant
        : await ensureParticipant(roomId, participant)
    const { joinedUser } = subscribeToRoom(roomId, ws, resolvedParticipant)

    sendToClient(ws, await buildRoomStateMessage(roomId))
    sendToClient(ws, await buildAuctionStateMessage(roomId))
    await sendTranscriptCatchUp(ws, roomId)

    if (joinedUser) {
        sendToRoom(roomId, {
            type: 'participant_joined',
            userId: resolvedParticipant.userId,
            username: resolvedParticipant.username,
        })
    }
}

async function ensureParticipant(roomId: string, participant: ConnectedParticipant): Promise<ConnectedParticipant> {
    try {
        const joinedParticipant = await joinRoom(roomId, participant.userId, participant.username)
        return {
            userId: joinedParticipant.user_id,
            username: joinedParticipant.screen_name,
        }
    } catch (err) {
        if (!(err instanceof AlreadyJoinedError)) {
            throw err
        }

        const existingParticipant = await getParticipant(roomId, participant.userId)
        if (!existingParticipant) {
            throw err
        }

        return {
            userId: existingParticipant.user_id,
            username: existingParticipant.screen_name,
        }
    }
}

async function handleLeaveRoom(ws: WebSocket, userId: string, roomId: string): Promise<void> {
    const { participant, removedLastSocketForUser } = unsubscribeFromRoom(roomId, ws)
    if (!participant || !removedLastSocketForUser) {
        return
    }

    await leaveRoom(roomId, userId)
    sendToRoom(roomId, {
        type: 'participant_left',
        userId: participant.userId,
        username: participant.username,
    })
}

async function handlePlaceBid(
    ws: WebSocket,
    participant: ConnectedParticipant,
    roomId: string,
    amount: number,
): Promise<void> {
    const amountCents = Math.round(amount * 100)
    if (!Number.isFinite(amount) || !Number.isInteger(amountCents) || amountCents <= 0) {
        sendRejected(ws, 'Invalid bid amount')
        return
    }

    const result = await placeBid({
        roomId,
        userId: participant.userId,
        amountCents,
        source: 'typed',
    })

    if (!result.success) {
        sendRejected(ws, rejectionReasonText(result.reason))
    }
}

async function handleDisconnect(ws: WebSocket): Promise<void> {
    const removals = unsubscribeSocket(ws)

    for (const removal of removals) {
        if (!removal.removedLastSocketForUser) {
            continue
        }

        await leaveRoom(removal.roomId, removal.participant.userId)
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
            return 'You must join the room before bidding'
        case 'bid_too_low':
            return 'Bid must exceed the current bid'
        case 'already_highest':
            return 'You are already the highest bidder'
        case 'rate_limited':
            return 'You are bidding too quickly'
        default:
            return 'Bid rejected'
    }
}

function sendRejected(ws: WebSocket, reason: string): void {
    sendToClient(ws, { type: 'bid_rejected', reason })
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
    initializeCountdowns()

    auctionEventBus.subscribe(async (event) => {
        switch (event.type) {
            case 'auction:started': {
                startCountdown(event.roomId, event.endTime)
                const item = await getAuctionItem(event.roomId)
                if (!item) {
                    return
                }

                sendToRoom(event.roomId, {
                    type: 'auction_start',
                    item,
                    startingPrice: centsToAmount(event.startingPriceCents),
                    duration: Math.max(Math.ceil((event.endTime.getTime() - Date.now()) / 1000), 0),
                    stateVersion: event.stateVersion,
                })
                await sendAuctionState(event.roomId)
                sendCountdownTick(event.roomId)
                break
            }
            case 'bid:placed':
                updateCountdown(event.roomId, event.endTime)
                sendToRoom(event.roomId, {
                    type: 'new_bid',
                    userId: event.userId,
                    username: event.displayName,
                    amount: centsToAmount(event.amountCents),
                    timeRemaining: secondsRemaining(event.endTime),
                    stateVersion: event.stateVersion,
                })
                await sendAuctionState(event.roomId)
                break
            case 'auction:extended':
                updateCountdown(event.roomId, event.newEndTime)
                break
            case 'auction:closed': {
                stopCountdown(event.roomId)
                const item = await getAuctionItem(event.roomId)
                if (!item) {
                    return
                }

                const message: AuctionEndMessage = {
                    type: 'auction_end',
                    winner: event.winnerUserId
                        ? {
                            userId: event.winnerUserId,
                            username: event.winnerDisplayName ?? event.winnerUserId,
                        }
                        : null,
                    winningBid: centsToAmount(event.finalPriceCents),
                    item,
                    stateVersion: event.stateVersion,
                }

                sendToRoom(event.roomId, message)
                await sendAuctionState(event.roomId)
                break
            }
            case 'narration:cancel':
                sendToRoom(event.roomId, toNarrationCancelMessage(event))
                break
            case 'narration:ready':
                sendToRoom(event.roomId, toNarrationReadyMessage(event))
                break
            case 'narration:audio_ready':
                sendToRoom(event.roomId, toNarrationAudioReadyMessage(event))
                if (event.audioUrl) {
                    sendToRoom(event.roomId, toNarrationAudioMessage({
                        roomId: event.roomId,
                        messageId: event.messageId,
                        text: event.text,
                        stateVersion: event.stateVersion,
                        priority: event.priority,
                        reason: event.reason,
                        audioUrl: event.audioUrl,
                    }))
                }
                break
            case 'room:audio_ready':
                sendToRoom(event.roomId, toRoomAudioMessage(event))
                break
            case 'bid:rejected':
            case 'auction:going_once':
            case 'auction:going_twice':
                break
        }
    })
}

function initializeCountdowns(): void {
    if (countdownsInitialized) {
        return
    }

    countdownsInitialized = true

    void appDb
        .selectFrom('rooms')
        .select(['id', 'end_time'])
        .where('status', '=', 'active')
        .where('end_time', 'is not', null)
        .execute()
        .then((rooms) => {
            for (const room of rooms) {
                if (room.end_time) {
                    startCountdown(room.id, room.end_time)
                }
            }
        })
        .catch((err) => {
            console.error('[WS] Failed to restore active countdowns:', err)
        })
}

function startCountdown(roomId: string, endTime: Date): void {
    stopCountdown(roomId)

    const timer = setInterval(() => {
        sendCountdownTick(roomId)
    }, 1000)

    roomCountdowns.set(roomId, { endTime, timer, lastTick: null })
}

function updateCountdown(roomId: string, endTime: Date): void {
    const countdown = roomCountdowns.get(roomId)
    if (!countdown) {
        startCountdown(roomId, endTime)
        return
    }

    countdown.endTime = endTime
    sendCountdownTick(roomId)
}

function stopCountdown(roomId: string): void {
    const countdown = roomCountdowns.get(roomId)
    if (!countdown) {
        return
    }

    clearInterval(countdown.timer)
    roomCountdowns.delete(roomId)
}

function sendCountdownTick(roomId: string): void {
    const countdown = roomCountdowns.get(roomId)
    if (!countdown) {
        return
    }

    const timeRemaining = secondsRemaining(countdown.endTime)
    if (countdown.lastTick === timeRemaining) {
        if (timeRemaining === 0) {
            stopCountdown(roomId)
        }
        return
    }

    countdown.lastTick = timeRemaining
    sendToRoom(roomId, { type: 'countdown_tick', timeRemaining })

    if (timeRemaining === 0) {
        stopCountdown(roomId)
    }
}

async function buildRoomStateMessage(roomId: string): Promise<RoomStateMessage> {
    const [auctionState, item] = await Promise.all([
        getAuctionState(roomId),
        getAuctionItem(roomId),
    ])

    if (!auctionState) {
        throw new Error('Room not found')
    }

    return {
        type: 'room_state',
        participants: listRoomParticipants(roomId),
        currentBid: centsToAmount(auctionState.room.current_price_cents),
        highestBidder: auctionState.leadingBidder
            ? {
                userId: auctionState.leadingBidder.userId,
                username: auctionState.leadingBidder.displayName,
            }
            : null,
        timeRemaining: auctionState.room.status === 'active' && auctionState.room.end_time
            ? secondsRemaining(auctionState.room.end_time)
            : 0,
        item,
        status: toFrontendStatus(auctionState.room.status),
        stateVersion: auctionState.room.state_version,
    }
}

async function buildAuctionStateMessage(roomId: string): Promise<AuctionStateMessage> {
    const [auctionState, itemId] = await Promise.all([
        getAuctionState(roomId),
        getAuctionItemId(roomId),
    ])

    if (!auctionState) {
        throw new Error('Room not found')
    }

    return {
        type: 'auction_state',
        auctionId: roomId,
        itemId,
        currentBid: centsToAmount(auctionState.room.current_price_cents),
        leaderId: auctionState.leadingBidder?.userId ?? null,
        status: toFrontendStatus(auctionState.room.status),
        stateVersion: auctionState.room.state_version,
    }
}

export function toFrontendStatus(status: 'waiting' | 'active' | 'closed'): RoomStateMessage['status'] {
    if (status === 'closed') {
        return 'ended'
    }

    return status
}

function centsToAmount(amountCents: number): number {
    return amountCents / 100
}

function secondsRemaining(endTime: Date): number {
    return Math.max(Math.ceil((endTime.getTime() - Date.now()) / 1000), 0)
}

async function getAuctionItem(roomId: string): Promise<AuctionItem | null> {
    const lot = await appDb
        .selectFrom('card_lots')
        .select([
            'title',
            'player_name',
            'card_set',
            'year',
            'card_number',
            'grader',
            'grade',
            'notes',
        ])
        .where('room_id', '=', roomId)
        .orderBy('created_at', 'asc')
        .executeTakeFirst()

    if (lot) {
        return {
            name: lot.title,
            description: describeLot(lot),
        }
    }

    const room = await appDb
        .selectFrom('rooms')
        .select(['title', 'description'])
        .where('id', '=', roomId)
        .executeTakeFirst()

    if (!room) {
        return null
    }

    return {
        name: room.title,
        description: room.description,
    }
}

async function getAuctionItemId(roomId: string): Promise<string | null> {
    const lot = await appDb
        .selectFrom('card_lots')
        .select(['id'])
        .where('room_id', '=', roomId)
        .orderBy('created_at', 'asc')
        .executeTakeFirst()

    return lot?.id ?? null
}

async function sendAuctionState(roomId: string): Promise<void> {
    sendToRoom(roomId, await buildAuctionStateMessage(roomId))
}

export function describeLot(lot: {
    player_name: string
    card_set: string
    year: number | null
    card_number: string | null
    grader: string | null
    grade: string | null
    notes: string | null
}): string {
    const parts = [
        lot.year ? String(lot.year) : null,
        lot.player_name,
        lot.card_set,
        lot.card_number ? `#${lot.card_number}` : null,
        lot.grader && lot.grade ? `${lot.grader} ${lot.grade}` : null,
        lot.notes,
    ].filter((part): part is string => Boolean(part && part.trim()))

    return parts.join(' • ')
}

export function toNarrationReadyMessage(event: {
    roomId: string
    messageId: string
    transcriptEntryId: string
    sequenceNumber: number
    entryType: string
    text: string
    stateVersion: number
    priority: number
    reason: string
    voice: string
    speed: number
}): NarrationReadyMessage {
    return {
        type: 'narration_ready',
        roomId: event.roomId,
        messageId: event.messageId,
        transcriptEntryId: event.transcriptEntryId,
        sequenceNumber: event.sequenceNumber,
        entryType: event.entryType,
        text: event.text,
        stateVersion: event.stateVersion,
        priority: event.priority,
        reason: event.reason,
        voice: event.voice,
        speed: event.speed,
    }
}

export function toNarrationAudioReadyMessage(event: {
    roomId: string
    messageId: string
    transcriptEntryId: string
    sequenceNumber: number
    entryType: string
    text: string
    audioUrl: string | null
    stateVersion: number
    priority: number
    reason: string
}): NarrationAudioReadyMessage {
    return {
        type: 'narration_audio_ready',
        roomId: event.roomId,
        messageId: event.messageId,
        transcriptEntryId: event.transcriptEntryId,
        sequenceNumber: event.sequenceNumber,
        entryType: event.entryType,
        text: event.text,
        audioUrl: event.audioUrl,
        stateVersion: event.stateVersion,
        priority: event.priority,
        reason: event.reason,
    }
}

export function toNarrationAudioMessage(event: {
    roomId: string
    messageId: string
    text: string
    stateVersion: number
    priority: number
    reason: string
    audioUrl: string
}): NarrationAudioMessage {
    return {
        type: 'narration_audio',
        auctionId: event.roomId,
        roomId: event.roomId,
        messageId: event.messageId,
        stateVersion: event.stateVersion,
        text: event.text,
        priority: event.priority,
        reason: event.reason,
        audioUrl: event.audioUrl,
    }
}

export function toNarrationCancelMessage(event: {
    roomId: string
    upToStateVersion: number
    messageId: string
    priority: number
}): NarrationCancelMessage {
    return {
        type: 'narration_cancel',
        auctionId: event.roomId,
        roomId: event.roomId,
        upToStateVersion: event.upToStateVersion,
        messageId: event.messageId,
        priority: event.priority,
    }
}

export function toRoomAudioMessage(event: {
    roomId: string
    audioUrl: string
    audioKind: 'narration' | 'effect' | 'custom'
    messageId?: string
    transcriptEntryId?: string
    sequenceNumber?: number
    entryType?: string
    text?: string
    stateVersion?: number
    priority?: number
    reason?: string
}): RoomAudioMessage {
    return {
        type: 'room_audio',
        roomId: event.roomId,
        audioUrl: event.audioUrl,
        audioKind: event.audioKind,
        ...(event.messageId ? { messageId: event.messageId } : {}),
        ...(event.transcriptEntryId ? { transcriptEntryId: event.transcriptEntryId } : {}),
        ...(event.sequenceNumber !== undefined ? { sequenceNumber: event.sequenceNumber } : {}),
        ...(event.entryType ? { entryType: event.entryType } : {}),
        ...(event.text ? { text: event.text } : {}),
        ...(event.stateVersion !== undefined ? { stateVersion: event.stateVersion } : {}),
        ...(event.priority !== undefined ? { priority: event.priority } : {}),
        ...(event.reason ? { reason: event.reason } : {}),
    }
}

export async function sendTranscriptCatchUp(ws: WebSocket, roomId: string): Promise<void> {
    const transcript = await listTranscriptEntries(roomId, 10)
    const messages = buildTranscriptCatchUpMessages(roomId, transcript)

    for (const message of messages) {
        sendToClient(ws, message)
    }
}

export function buildTranscriptCatchUpMessages(
    roomId: string,
    transcript: AuctionTranscriptEntry[],
): Array<NarrationReadyMessage | NarrationAudioReadyMessage | NarrationAudioMessage | RoomAudioMessage> {
    const messages: Array<NarrationReadyMessage | NarrationAudioReadyMessage | NarrationAudioMessage | RoomAudioMessage> = []

    for (const entry of transcript) {
        const metadata = entry.metadata as Record<string, unknown>
        messages.push(toNarrationReadyMessage({
            roomId,
            messageId: entry.id,
            transcriptEntryId: entry.id,
            sequenceNumber: entry.sequence_number,
            entryType: entry.entry_type,
            text: entry.content,
            stateVersion: typeof metadata.stateVersion === 'number' ? metadata.stateVersion : 0,
            priority: typeof metadata.priority === 'number' ? metadata.priority : 0,
            reason: typeof metadata.reason === 'string' ? metadata.reason : entry.entry_type,
            voice: typeof metadata.voice === 'string' ? metadata.voice : '',
            speed: typeof metadata.speed === 'number' ? metadata.speed : 1,
        }))

        if (!entry.audio_url) {
            continue
        }

        messages.push(toNarrationAudioReadyMessage({
            roomId,
            messageId: entry.id,
            transcriptEntryId: entry.id,
            sequenceNumber: entry.sequence_number,
            entryType: entry.entry_type,
            text: entry.content,
            audioUrl: entry.audio_url,
            stateVersion: typeof metadata.stateVersion === 'number' ? metadata.stateVersion : 0,
            priority: typeof metadata.priority === 'number' ? metadata.priority : 0,
            reason: typeof metadata.reason === 'string' ? metadata.reason : entry.entry_type,
        }))
        messages.push(toNarrationAudioMessage({
            roomId,
            messageId: entry.id,
            text: entry.content,
            stateVersion: typeof metadata.stateVersion === 'number' ? metadata.stateVersion : 0,
            priority: typeof metadata.priority === 'number' ? metadata.priority : 0,
            reason: typeof metadata.reason === 'string' ? metadata.reason : entry.entry_type,
            audioUrl: entry.audio_url,
        }))
        messages.push(toRoomAudioMessage({
            roomId,
            audioUrl: entry.audio_url,
            audioKind: 'narration',
            messageId: entry.id,
            transcriptEntryId: entry.id,
            sequenceNumber: entry.sequence_number,
            entryType: entry.entry_type,
            text: entry.content,
            stateVersion: typeof metadata.stateVersion === 'number' ? metadata.stateVersion : 0,
            priority: typeof metadata.priority === 'number' ? metadata.priority : 0,
            reason: typeof metadata.reason === 'string' ? metadata.reason : entry.entry_type,
        }))
    }

    return messages
}
