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
  stateVersion: number
}

export interface AuctionStateMessage {
    type: 'auction_state'
    auctionId: string
    itemId: string | null
    currentBid: number
    leaderId: string | null
    status: 'waiting' | 'active' | 'ended'
    stateVersion: number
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
    stateVersion: number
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
    stateVersion: number
}

export interface AuctionEndMessage {
    type: 'auction_end'
    winner: { userId: string; username: string } | null
    winningBid: number
    item: AuctionItem
    stateVersion: number
}

export interface NarrationReadyMessage {
    type: 'narration_ready'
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
}

export interface NarrationAudioReadyMessage {
    type: 'narration_audio_ready'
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
}

export interface NarrationAudioMessage {
    type: 'narration_audio'
    auctionId: string
    roomId: string
    messageId: string
    stateVersion: number
    text: string
    priority: number
    reason: string
    audioUrl: string
}

export interface NarrationCancelMessage {
    type: 'narration_cancel'
    auctionId: string
    roomId: string
    upToStateVersion: number
    messageId: string
    priority: number
}

export interface RoomAudioMessage {
  type: 'room_audio'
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
    | AuctionStateMessage
    | ParticipantJoinedMessage
    | ParticipantLeftMessage
    | NewBidMessage
    | BidRejectedMessage
    | CountdownTickMessage
    | AuctionStartMessage
    | AuctionEndMessage
    | NarrationReadyMessage
    | NarrationAudioReadyMessage
    | NarrationAudioMessage
    | NarrationCancelMessage
    | RoomAudioMessage
    | PongMessage
    | ErrorMessage

export interface RoomSubscription {
    sockets: Map<WebSocket, ConnectedParticipant>
}
