import type WebSocket from 'ws'

export interface AuctionItem {
    name: string
    description: string
    imageUrl?: string
}

export interface ConnectedParticipant {
    userId: string
    username: string
}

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

export interface RoomStateMessage {
    type: 'room_state'
    participants: Array<{ userId: string; username: string }>
    currentBid: number
    highestBidder: { userId: string; username: string } | null
    timeRemaining: number
    item: AuctionItem | null
    status: 'waiting' | 'active' | 'ended'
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

export interface NarrationReadyMessage {
    type: 'narration_ready'
    roomId: string
    transcriptEntryId: string
    sequenceNumber: number
    entryType: string
    text: string
}

export interface NarrationAudioReadyMessage {
    type: 'narration_audio_ready'
    roomId: string
    transcriptEntryId: string
    sequenceNumber: number
    entryType: string
    text: string
    audioUrl: string | null
}

export interface RoomAudioMessage {
    type: 'room_audio'
    roomId: string
    audioUrl: string
    audioKind: 'narration' | 'effect' | 'custom'
    transcriptEntryId?: string
    sequenceNumber?: number
    entryType?: string
    text?: string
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
    | NarrationReadyMessage
    | NarrationAudioReadyMessage
    | RoomAudioMessage
    | PongMessage
    | ErrorMessage

export interface RoomSubscription {
    sockets: Map<WebSocket, ConnectedParticipant>
}
