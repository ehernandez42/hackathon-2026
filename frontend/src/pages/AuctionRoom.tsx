import { useEffect, useCallback, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useWebSocket } from '../hooks/useWebSocket'
import { useAuction } from '../hooks/useAuction'
import { useAudio } from '../hooks/useAudio'
import { Countdown } from '../components/Countdown'
import { ItemCard } from '../components/ItemCard'
import { BidPanel } from '../components/BidPanel'
import { Participants } from '../components/Participants'
import type { ServerMessage } from '../types'
import './AuctionRoom.css'

const CONNECTION_STATUS_LABEL: Record<string, string> = {
  connecting: 'Connecting...',
  connected: 'Connected',
  disconnected: 'Disconnected',
  reconnecting: 'Reconnecting...',
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function AuctionRoom() {
  const { roomId } = useParams<{ roomId: string }>()
  const navigate = useNavigate()
  const { token, user } = useAuth()
  const { auctionState, handleMessage, clearRejection } = useAuction()
  const {
    enqueueUrl,
    interruptAndPlay,
    cancelUpToStateVersion,
    isPlaying: isAudioPlaying,
    currentPriority,
    isMuted,
    toggleMute,
    volume,
    setVolume,
  } = useAudio()
  const currentStateVersionRef = useRef(0)

  useEffect(() => {
    currentStateVersionRef.current = auctionState.stateVersion
  }, [auctionState.stateVersion])

  const handleWsMessage = useCallback(
    (message: ServerMessage) => {
      if (message.type === 'auction_state') {
        currentStateVersionRef.current = Math.max(currentStateVersionRef.current, message.stateVersion)
      }

      if (message.type === 'narration_cancel') {
        cancelUpToStateVersion(message.upToStateVersion)
      }

      if (message.type === 'narration_audio') {
        if (message.stateVersion < currentStateVersionRef.current) {
          handleMessage(message)
          return
        }

        const input = {
          url: message.audioUrl,
          dedupeKey: `narration:${message.messageId}`,
          priority: message.priority,
          stateVersion: message.stateVersion,
        }

        if (isAudioPlaying && message.priority > currentPriority) {
          interruptAndPlay(input)
        } else {
          enqueueUrl(input)
        }
      }

      if (message.type === 'room_audio') {
        if (typeof message.stateVersion === 'number' && message.stateVersion < currentStateVersionRef.current) {
          handleMessage(message)
          return
        }

        const dedupeKey =
          message.messageId
            ? `${message.audioKind}:${message.messageId}`
            : message.transcriptEntryId
              ? `${message.audioKind}:${message.transcriptEntryId}`
            : `${message.audioKind}:${message.audioUrl}`

        const input = {
          url: message.audioUrl,
          dedupeKey,
          priority: message.priority ?? 0,
          stateVersion: message.stateVersion ?? currentStateVersionRef.current,
        }

        if (isAudioPlaying && (message.priority ?? 0) > currentPriority) {
          interruptAndPlay(input)
        } else {
          enqueueUrl(input)
        }
      }

      handleMessage(message)
    },
    [cancelUpToStateVersion, currentPriority, enqueueUrl, handleMessage, interruptAndPlay, isAudioPlaying],
  )

  const { send, sendIfOpen, connectionStatus } = useWebSocket({
    token,
    onMessage: handleWsMessage,
  })

  // Rejoin every time the socket becomes healthy so room_state is refreshed after reconnects.
  useEffect(() => {
    if (!roomId || connectionStatus !== 'connected') return
    send({ type: 'join_room', roomId })
  }, [roomId, connectionStatus, send])

  // Best-effort leave only if the socket is still open during unmount.
  useEffect(() => {
    return () => {
      if (roomId) {
        sendIfOpen({ type: 'leave_room', roomId })
      }
    }
  }, [roomId, sendIfOpen])

  const handlePlaceBid = useCallback(
    (amount: number) => {
      if (!roomId) return
      send({ type: 'place_bid', roomId, amount })
    },
    [roomId, send],
  )

  if (!roomId) {
    return (
      <div className="auction-room__error-page">
        <p>Invalid room ID.</p>
        <button type="button" onClick={() => navigate('/lobby')}>
          Back to lobby
        </button>
      </div>
    )
  }

  const {
    item,
    currentBid,
    highestBidder,
    timeRemaining,
    status,
    participants,
    bidHistory,
    lastRejectionReason,
    auctionEndResult,
    hasReceivedRoomState,
    lastErrorMessage,
  } = auctionState

  const shouldShowLoadingCard = !hasReceivedRoomState
  const shouldShowWaitingCard = hasReceivedRoomState && !item && status === 'waiting'
  const shouldShowUnavailableCard = hasReceivedRoomState && !item && status !== 'waiting'

  return (
    <div className="auction-room">
      {/* Top bar */}
      <header className="auction-room__topbar">
        <div className="auction-room__topbar-left">
          <button
            type="button"
            className="auction-room__back-btn"
            onClick={() => navigate('/lobby')}
            aria-label="Back to lobby"
          >
            &#8592; Lobby
          </button>
          <div className="auction-room__room-name">
            Room <span className="auction-room__room-id">{roomId.slice(0, 8)}&hellip;</span>
          </div>
        </div>

        <div className="auction-room__topbar-right">
          {/* Audio controls */}
          <div className="auction-room__audio-controls">
            {isAudioPlaying && (
              <span
                className="auction-room__audio-indicator"
                aria-label="Auctioneer is speaking"
                title="Auctioneer is speaking"
              >
                <span className="auction-room__audio-dot" aria-hidden="true" />
                Speaking
              </span>
            )}
            <button
              type="button"
              className={`auction-room__mute-btn ${isMuted ? 'auction-room__mute-btn--muted' : ''}`}
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute auctioneer' : 'Mute auctioneer'}
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? '🔇' : '🔊'}
            </button>
            <input
              type="range"
              className="auction-room__volume-slider"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              aria-label="Volume"
              title="Volume"
            />
          </div>

          {/* Participant count */}
          <span className="auction-room__participant-count" aria-label={`${participants.length} participants`}>
            {participants.length} online
          </span>

          {/* Connection status */}
          <span
            className={`auction-room__connection-status auction-room__connection-status--${connectionStatus}`}
            aria-live="polite"
            aria-label={`Connection status: ${CONNECTION_STATUS_LABEL[connectionStatus]}`}
          >
            <span className="auction-room__connection-dot" aria-hidden="true" />
            {CONNECTION_STATUS_LABEL[connectionStatus]}
          </span>
        </div>
      </header>

      {/* Auction end banner */}
      {auctionEndResult && (
        <div className="auction-room__end-banner" role="status" aria-live="polite">
          {auctionEndResult.winner ? (
            <>
              <strong>Sold!</strong> {auctionEndResult.item.name} won by{' '}
              <strong>{auctionEndResult.winner.username}</strong> for{' '}
              <strong>{formatCurrency(auctionEndResult.winningBid)}</strong>
            </>
          ) : (
            <>
              <strong>Auction ended</strong> — no winner
            </>
          )}
        </div>
      )}

      {lastErrorMessage && (
        <div className="auction-room__room-alert" role="alert">
          {lastErrorMessage}
        </div>
      )}

      {/* Main grid */}
      <div className="auction-room__grid">
        {/* Left: item card */}
        <div className="auction-room__col auction-room__col--item">
          {item ? (
            <ItemCard item={item} />
          ) : shouldShowLoadingCard ? (
            <div className="auction-room__loading-card" aria-live="polite">
              <div className="auction-room__spinner" aria-hidden="true" />
              <span>Joining room...</span>
            </div>
          ) : shouldShowWaitingCard ? (
            <div className="auction-room__loading-card auction-room__loading-card--waiting" aria-live="polite">
              <strong>Auction has not started yet</strong>
              <span>This room is connected and waiting for the seller to start the next lot.</span>
            </div>
          ) : shouldShowUnavailableCard ? (
            <div className="auction-room__loading-card auction-room__loading-card--waiting" aria-live="polite">
              <strong>No active lot</strong>
              <span>The room is connected, but there is no item available right now.</span>
            </div>
          ) : (
            <div className="auction-room__loading-card" aria-live="polite">
              <div className="auction-room__spinner" aria-hidden="true" />
              <span>Loading item...</span>
            </div>
          )}
        </div>

        {/* Center: countdown + current bid */}
        <div className="auction-room__col auction-room__col--center">
          <Countdown timeRemaining={timeRemaining} status={status} />

          <div className="auction-room__current-bid-section">
            <div className="auction-room__bid-label">Current bid</div>
            <div
              className="auction-room__current-bid"
              aria-live="polite"
              aria-label={`Current bid: ${formatCurrency(currentBid)}`}
            >
              {formatCurrency(currentBid)}
            </div>
            {highestBidder && (
              <div className="auction-room__highest-bidder">
                Leading:{' '}
                <strong className={highestBidder.userId === user?.id ? 'auction-room__you' : ''}>
                  {highestBidder.userId === user?.id
                    ? `${highestBidder.username} (you)`
                    : highestBidder.username}
                </strong>
              </div>
            )}
          </div>

          {/* Bid panel (bottom of center column on wider screens) */}
          <div className="auction-room__bid-panel-wrapper">
            <BidPanel
              currentBid={currentBid}
              auctionStatus={status}
              bidHistory={bidHistory}
              rejectionReason={lastRejectionReason}
              onPlaceBid={handlePlaceBid}
              onClearRejection={clearRejection}
            />
          </div>
        </div>

        {/* Right: participants */}
        <div className="auction-room__col auction-room__col--participants">
          <Participants
            participants={participants}
            highestBidderId={highestBidder?.userId ?? null}
            currentUserId={user?.id ?? null}
          />
        </div>
      </div>
    </div>
  )
}
