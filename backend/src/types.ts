import type WebSocket from 'ws'
import type { AuctionTranscriptEntry, RoomStatus } from './db/types'

export interface ConnectedParticipant {
    userId: string
    username: string
}

export interface AuctionSocketState {
    roomId: string
    participant: ConnectedParticipant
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

export interface AuctionSubscribeMessage {
    type: 'auction:subscribe'
    roomId: string
}

export interface AuctionUnsubscribeMessage {
    type: 'auction:unsubscribe'
    roomId: string
}

export interface BidPlaceMessage {
    type: 'bid:place'
    roomId: string
    amountCents: number
}

export interface PingMessage {
    type: 'ping'
}

export type ClientMessage =
    | JoinRoomMessage
    | LeaveRoomMessage
    | PlaceBidMessage
    | AuctionSubscribeMessage
    | AuctionUnsubscribeMessage
    | BidPlaceMessage
    | PingMessage

export interface AuctionStateMessage {
    type: 'auction:state'
    room: {
        id: string
        title: string
        description: string
        status: RoomStatus
        startingPriceCents: number
        currentPriceCents: number
        bidCount: number
        endTime: string | null
    }
    leadingBidder: { userId: string; displayName: string } | null
    participants: Array<{ userId: string; username: string }>
    transcript: Array<{
        id: string
        entryType: string
        content: string
        audioUrl: string | null
        sequenceNumber: number
        createdAt: string
    }>
}

export interface AuctionUpdateMessage {
    type: 'auction:update'
    roomId: string
    currentPriceCents: number
    bidCount: number
    endTime: string
    leadingBidder: { userId: string; displayName: string } | null
}

export interface BidAcceptedMessage {
    type: 'bid:accepted'
    roomId: string
    bid: {
        id: string
        userId: string
        displayName: string
        amountCents: number
        createdAt: string
    }
    room: {
        currentPriceCents: number
        bidCount: number
        endTime: string
        status: 'active' | 'closed'
    }
}

export interface BidRejectedMessage {
    type: 'bid:rejected'
    roomId: string
    reason: string
}

export interface AuctionNarrationMessage {
    type: 'auction:narration'
    roomId: string
    entry: {
        id: string
        entryType: string
        content: string
        audioUrl: string | null
        sequenceNumber: number
        createdAt: string
    }
}

export interface AuctionClosedMessage {
    type: 'auction:closed'
    roomId: string
    winner: { userId: string | null; displayName: string | null } | null
    finalPriceCents: number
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

export interface PongMessage {
    type: 'pong'
}

export interface ErrorMessage {
    type: 'error'
    message: string
}

export type ServerMessage =
    | AuctionStateMessage
    | AuctionUpdateMessage
    | BidAcceptedMessage
    | BidRejectedMessage
    | AuctionNarrationMessage
    | AuctionClosedMessage
    | ParticipantJoinedMessage
    | ParticipantLeftMessage
    | PongMessage
    | ErrorMessage

export interface RoomSubscription {
    sockets: Map<WebSocket, ConnectedParticipant>
}

export function toTranscriptPayload(entry: AuctionTranscriptEntry): AuctionStateMessage['transcript'][number] {
    return {
        id: entry.id,
        entryType: entry.entry_type,
        content: entry.content,
        audioUrl: entry.audio_url,
        sequenceNumber: entry.sequence_number,
        createdAt: entry.created_at.toISOString(),
    }
}
