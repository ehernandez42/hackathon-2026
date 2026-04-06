// ---------------------------------------------------------------------------
// Domain types — mirrored from backend, stripped of Node/server-only things
// ---------------------------------------------------------------------------

export type UserRole = 'user' | 'seller' | 'auctioneer' | 'admin'
export type RoomStatus = 'waiting' | 'active' | 'closed'
export type RoomPhase = 'waiting' | 'active' | 'ended'

export interface AuthUser {
  id: string
  email: string
  name: string
  role: UserRole
}

export interface AuctionItem {
  name: string
  description: string
  imageUrl?: string
}

export interface Room {
  id: string
  status: RoomStatus
  first_bid_at: string | null
  created_at: string
  closed_at: string | null
  winner_participant_id: string | null
  winning_bid_id: string | null
}

export interface Participant {
  id: string
  room_id: string
  user_id: string
  screen_name: string
  paddle_number: number
  joined_at: string
  is_active: boolean
}

export interface Bid {
  id: string
  room_id: string
  participant_id: string
  amount: string
  source: 'button' | 'typed' | 'voice'
  created_at: string
  is_valid: boolean
}

// ---------------------------------------------------------------------------
// WebSocket message types — Client → Server
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// WebSocket message types — Server → Client
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Local auction state
// ---------------------------------------------------------------------------

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'reconnecting'

export interface BidHistoryEntry {
  userId: string
  username: string
  amount: number
  timestamp: number
}

export interface ParticipantState {
  userId: string
  username: string
  /** Most recent bid amount placed in this session, if any */
  lastBid?: number
}

export interface AuctionState {
  item: AuctionItem | null
  currentBid: number
  highestBidder: { userId: string; username: string } | null
  timeRemaining: number
  status: RoomPhase
  participants: ParticipantState[]
  bidHistory: BidHistoryEntry[]
  lastRejectionReason: string | null
  auctionEndResult: AuctionEndMessage | null
}
