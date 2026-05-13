import { useReducer, useCallback } from 'react'
import type {
  AuctionState,
  ServerMessage,
  BidHistoryEntry,
  ParticipantState,
} from '../types'

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

const INITIAL_STATE: AuctionState = {
  item: null,
  currentBid: 0,
  highestBidder: null,
  timeRemaining: 0,
  status: 'waiting',
  stateVersion: 0,
  participants: [],
  bidHistory: [],
  lastRejectionReason: null,
  auctionEndResult: null,
  hasReceivedRoomState: false,
  lastErrorMessage: null,
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

type Action = { type: 'WS_MESSAGE'; payload: ServerMessage } | { type: 'CLEAR_REJECTION' }

// ---------------------------------------------------------------------------
// Reducer
// ---------------------------------------------------------------------------

function auctionReducer(state: AuctionState, action: Action): AuctionState {
  if (action.type === 'CLEAR_REJECTION') {
    return { ...state, lastRejectionReason: null }
  }

  const msg = action.payload

  switch (msg.type) {
    case 'room_state': {
      const participants: ParticipantState[] = msg.participants.map((p) => ({
        userId: p.userId,
        username: p.username,
        lastBid: undefined,
      }))
      return {
        ...state,
        item: msg.item,
        currentBid: msg.currentBid,
        highestBidder: msg.highestBidder,
        timeRemaining: msg.timeRemaining,
        status: msg.status,
        stateVersion: msg.stateVersion,
        participants,
        hasReceivedRoomState: true,
        auctionEndResult: msg.status === 'ended' ? state.auctionEndResult : null,
        lastRejectionReason: null,
        lastErrorMessage: null,
      }
    }

    case 'participant_joined': {
      const alreadyIn = state.participants.some((p) => p.userId === msg.userId)
      if (alreadyIn) return state
      return {
        ...state,
        participants: [
          ...state.participants,
          { userId: msg.userId, username: msg.username },
        ],
      }
    }

    case 'participant_left': {
      return {
        ...state,
        participants: state.participants.filter((p) => p.userId !== msg.userId),
      }
    }

    case 'new_bid': {
      const entry: BidHistoryEntry = {
        userId: msg.userId,
        username: msg.username,
        amount: msg.amount,
        timestamp: Date.now(),
      }
      const updatedParticipants = state.participants.map((p) =>
        p.userId === msg.userId ? { ...p, lastBid: msg.amount } : p,
      )
      return {
        ...state,
        currentBid: msg.amount,
        highestBidder: { userId: msg.userId, username: msg.username },
        timeRemaining: msg.timeRemaining,
        stateVersion: msg.stateVersion,
        participants: updatedParticipants,
        bidHistory: [entry, ...state.bidHistory],
        lastRejectionReason: null,
      }
    }

    case 'bid_rejected': {
      return { ...state, lastRejectionReason: msg.reason }
    }

    case 'countdown_tick': {
      return { ...state, timeRemaining: msg.timeRemaining }
    }

    case 'auction_start': {
      return {
        ...state,
        item: msg.item,
        currentBid: msg.startingPrice,
        highestBidder: null,
        timeRemaining: msg.duration,
        status: 'active',
        stateVersion: msg.stateVersion,
        bidHistory: [],
        lastRejectionReason: null,
        auctionEndResult: null,
        hasReceivedRoomState: true,
        lastErrorMessage: null,
      }
    }

    case 'auction_end': {
      return {
        ...state,
        item: msg.item,
        currentBid: msg.winningBid,
        highestBidder: msg.winner,
        status: 'ended',
        stateVersion: msg.stateVersion,
        timeRemaining: 0,
        lastRejectionReason: null,
        auctionEndResult: msg,
      }
    }

    case 'auction_state': {
      const highestBidder =
        msg.leaderId && state.highestBidder?.userId === msg.leaderId
          ? state.highestBidder
          : msg.leaderId
            ? { userId: msg.leaderId, username: state.highestBidder?.username ?? msg.leaderId }
            : null

      return {
        ...state,
        currentBid: msg.currentBid,
        highestBidder,
        status: msg.status,
        stateVersion: msg.stateVersion,
      }
    }

    case 'error': {
      return {
        ...state,
        lastErrorMessage: msg.message,
      }
    }

    // pong / error / audio_chunk — no auction state change needed
    default:
      return state
  }
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

interface UseAuctionReturn {
  auctionState: AuctionState
  handleMessage: (message: ServerMessage) => void
  clearRejection: () => void
}

export function useAuction(): UseAuctionReturn {
  const [auctionState, dispatch] = useReducer(auctionReducer, INITIAL_STATE)

  const handleMessage = useCallback((message: ServerMessage) => {
    dispatch({ type: 'WS_MESSAGE', payload: message })
  }, [])

  const clearRejection = useCallback(() => {
    dispatch({ type: 'CLEAR_REJECTION' })
  }, [])

  return { auctionState, handleMessage, clearRejection }
}
