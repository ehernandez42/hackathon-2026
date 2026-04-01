import type WebSocket from 'ws'

// --- Participant identity attached to a WebSocket connection ---

export interface ConnectedParticipant {
    userId: string
    username: string
}

// --- In-memory room state ---

export interface AuctionItem {
    name: string
    description: string
    imageUrl?: string
}

export interface HighestBidder {
    userId: string
    username: string
    bidId: string
}

export type RoomPhase = 'waiting' | 'active' | 'ended'

export interface RoomState {
    id: string
    item: AuctionItem
    participants: Map<WebSocket, ConnectedParticipant>
    currentBid: number
    highestBidder: HighestBidder | null
    startingPrice: number
    minIncrement: number
    timeRemaining: number
    status: RoomPhase
    timerInterval: ReturnType<typeof setInterval> | null
    cleanupTimeout: ReturnType<typeof setTimeout> | null
    /** Last bid timestamp per userId for rate-limiting */
    lastBidAt: Map<string, number>
}

// --- WebSocket message shapes (Client → Server) ---

export interface JoinRoomMessage {
    type: 'join_room'
    roomId: string
}

export interface LeaveRoomMessage {
    type: 'leave_room'
    roomId: string
}

export interface PlaceBidMessage {
    type: 'place_bid'
    roomId: string
    amount: number
}

export interface PingMessage {
    type: 'ping'
}

export type ClientMessage =
    | JoinRoomMessage
    | LeaveRoomMessage
    | PlaceBidMessage
    | PingMessage

// --- WebSocket message shapes (Server → Client) ---

export interface RoomStateMessage {
    type: 'room_state'
    participants: Array<{ userId: string; username: string }>
    currentBid: number
    highestBidder: { userId: string; username: string } | null
    timeRemaining: number
    item: AuctionItem
    status: RoomPhase
}

export interface ParticipantJoinedMessage {
    type: 'participant_joined'
    userId: string
    username: string
}

export interface ParticipantLeftMessage {
    type: 'participant_left'
    userId: string
    username: string
}

export interface NewBidMessage {
    type: 'new_bid'
    userId: string
    username: string
    amount: number
    timeRemaining: number
}

export interface BidRejectedMessage {
    type: 'bid_rejected'
    reason: string
}

export interface CountdownTickMessage {
    type: 'countdown_tick'
    timeRemaining: number
}

export interface AuctionStartMessage {
    type: 'auction_start'
    item: AuctionItem
    startingPrice: number
    duration: number
}

export interface AuctionEndMessage {
    type: 'auction_end'
    winner: { userId: string; username: string } | null
    winningBid: number
    item: AuctionItem
}

export interface PongMessage {
    type: 'pong'
}

export interface ErrorMessage {
    type: 'error'
    message: string
}

export type ServerMessage =
    | RoomStateMessage
    | ParticipantJoinedMessage
    | ParticipantLeftMessage
    | NewBidMessage
    | BidRejectedMessage
    | CountdownTickMessage
    | AuctionStartMessage
    | AuctionEndMessage
    | PongMessage
    | ErrorMessage
