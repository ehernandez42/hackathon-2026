import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useSharedAudio } from '../context/useSharedAudio'
import type { Room } from '../types'
import { WorkspaceToggle } from '../components/WorkspaceToggle'
import { apiFetch } from '../lib/api-client'
import { apiPaths } from '../lib/api'
import { hasRole, isSellerCapable } from '../utils/roles'
import './Lobby.css'

interface RoomsResponse {
  rooms: Room[]
}

interface JoinRoomResponse {
  participant: {
    id: string
    room_id: string
    user_id: string
    screen_name: string
    paddle_number: number
  }
  error?: string
}

const STATUS_LABEL: Record<Room['status'], string> = {
  waiting: 'Waiting',
  active: 'Live',
  closed: 'Closed',
}

function formatDate(dateStr: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(dateStr))
}

export function Lobby() {
  const { token, user, logout } = useAuth()
  const { isAudioUnlocked, unlockAudio } = useSharedAudio()
  const navigate = useNavigate()
  const [rooms, setRooms] = useState<Room[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [joiningRoomId, setJoiningRoomId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [screenName, setScreenName] = useState(user?.name ?? '')
  const [pendingJoinRoomId, setPendingJoinRoomId] = useState<string | null>(null)

  const fetchRooms = useCallback(async () => {
    if (!token) return
    try {
      const res = await apiFetch(apiPaths.rooms.list(), {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.status === 401) {
        logout()
        navigate('/')
        return
      }
      const data = (await res.json()) as RoomsResponse
      setRooms(data.rooms ?? [])
    } catch {
      setErrorMessage('Failed to load rooms. Please refresh.')
    } finally {
      setIsLoading(false)
    }
  }, [token, logout, navigate])

  useEffect(() => {
    void fetchRooms()
    // Poll for room status updates every 10s
    const interval = setInterval(() => { void fetchRooms() }, 10_000)
    return () => clearInterval(interval)
  }, [fetchRooms])

  const handleJoinRoom = async (roomId: string, chosenScreenName: string) => {
    if (!token) return
    setJoiningRoomId(roomId)
    setErrorMessage(null)
    try {
      const res = await apiFetch(apiPaths.rooms.participants(roomId), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ screen_name: chosenScreenName }),
      })
      const data = (await res.json()) as JoinRoomResponse
      if (!res.ok && res.status !== 409) {
        // 409 = already joined, that's fine — just navigate
        setErrorMessage(data.error ?? 'Failed to join room')
        return
      }
      navigate(`/room/${roomId}`)
    } catch {
      setErrorMessage('Network error — please try again.')
    } finally {
      setJoiningRoomId(null)
    }
  }

  const handleScreenNameSubmit = async (roomId: string) => {
    if (!screenName.trim()) return
    await handleJoinRoom(roomId, screenName.trim())
    setPendingJoinRoomId(null)
  }

  const handleEnableAudio = async () => {
    const unlocked = await unlockAudio()
    setErrorMessage(
      unlocked ? null : 'Audio is still blocked by the browser. Try clicking Enable Audio again.',
    )
  }

  const isSeller = isSellerCapable(user)
  const canManageRooms = isSeller
  const activeRooms = rooms.filter((r) => r.status !== 'closed')
  const closedRooms = rooms.filter((r) => r.status === 'closed')

  return (
    <div className="lobby">
      <header className="lobby__header">
        <div className="lobby__header-left">
          <div className="lobby__logo" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect width="32" height="32" rx="8" fill="var(--accent)" />
              <path d="M8 22l3-7 5 5 3-4 5 6H8z" fill="white" opacity="0.9" />
            </svg>
          </div>
          <div className="seller-shell__brand-copy">
            <span className="lobby__brand">Auction Room</span>
            <span className="seller-shell__role">Buyer view</span>
          </div>
        </div>
        <div className="lobby__header-right">
          <WorkspaceToggle user={user} activeWorkspace="buyer" />
          <span className="lobby__username">{user?.name}</span>
          <button className="lobby__logout-btn" onClick={logout} type="button">
            Sign out
          </button>
        </div>
      </header>

      <main className="lobby__main">
        <div className="lobby__top-bar">
          <h1 className="lobby__title">Live Auction Rooms</h1>
          <div className="lobby__actions">
            {isSeller && (
              <button
                type="button"
                className="lobby__seller-btn"
                onClick={() => navigate('/seller/dashboard')}
              >
                Seller Dashboard
              </button>
            )}
            <button
              type="button"
              className="lobby__refresh-btn"
              onClick={() => { void fetchRooms() }}
              aria-label="Refresh room list"
            >
              Refresh
            </button>
            {canManageRooms && (
              <button
                type="button"
                className="lobby__create-btn"
                onClick={() => navigate('/seller/auctions/create')}
              >
                Create Auction
              </button>
            )}
          </div>
        </div>

        {errorMessage && (
          <div className="lobby__error" role="alert">
            {errorMessage}
            <button
              type="button"
              className="lobby__error-close"
              onClick={() => setErrorMessage(null)}
              aria-label="Dismiss"
            >
              &times;
            </button>
          </div>
        )}

        {pendingJoinRoomId && (
          <div className="lobby__screen-name-modal" role="dialog" aria-modal="true" aria-label="Choose screen name">
            <div className="lobby__screen-name-card">
              <h2 className="lobby__screen-name-title">Choose your screen name</h2>
              <p className="lobby__screen-name-subtitle">This is how other participants will see you.</p>
              <div className="lobby__screen-name-audio">
                <div className="lobby__screen-name-audio-copy">
                  <strong>{isAudioUnlocked ? 'Audio enabled' : 'Enable auction audio'}</strong>
                  <span>
                    {isAudioUnlocked
                      ? 'Room narration and effects can now start without another click.'
                      : 'Turn this on now if you want auction clips to play as soon as you enter the room.'}
                  </span>
                </div>
                <button
                  type="button"
                  className={`lobby__screen-name-audio-btn ${isAudioUnlocked ? 'lobby__screen-name-audio-btn--enabled' : ''}`}
                  onClick={() => { void handleEnableAudio() }}
                  disabled={isAudioUnlocked}
                >
                  {isAudioUnlocked ? 'Audio Enabled' : 'Enable Audio'}
                </button>
              </div>
              <input
                type="text"
                className="lobby__screen-name-input"
                value={screenName}
                onChange={(e) => setScreenName(e.target.value)}
                placeholder="Your screen name"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleScreenNameSubmit(pendingJoinRoomId)
                  if (e.key === 'Escape') setPendingJoinRoomId(null)
                }}
              />
              <div className="lobby__screen-name-actions">
                <button
                  type="button"
                  className="lobby__screen-name-cancel"
                  onClick={() => setPendingJoinRoomId(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="lobby__screen-name-confirm"
                  onClick={() => void handleScreenNameSubmit(pendingJoinRoomId)}
                  disabled={!screenName.trim()}
                >
                  Join Room
                </button>
              </div>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="lobby__loading" aria-live="polite">
            <div className="lobby__spinner" aria-hidden="true" />
            Loading rooms...
          </div>
        ) : (
          <>
            {activeRooms.length === 0 ? (
              <div className="lobby__empty">
                <p>No active auction rooms right now.</p>
                {(hasRole(user, 'seller') || hasRole(user, 'admin')) && (
                  <p className="lobby__empty-hint">Create a room to get started.</p>
                )}
              </div>
            ) : (
              <section className="lobby__section">
                <h2 className="lobby__section-title">Active Rooms</h2>
                <ul className="lobby__room-list" role="list">
                  {activeRooms.map((room) => (
                    <li key={room.id} className="lobby__room-card">
                      <div className="lobby__room-info">
                        <div className="lobby__room-id">Room {room.id.slice(0, 8)}&hellip;</div>
                        <div className="lobby__room-meta">
                          <span
                            className={`lobby__room-status lobby__room-status--${room.status}`}
                          >
                            {STATUS_LABEL[room.status]}
                          </span>
                          <span className="lobby__room-created">
                            Created {formatDate(room.created_at)}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="lobby__join-btn"
                        onClick={() => setPendingJoinRoomId(room.id)}
                        disabled={joiningRoomId === room.id}
                      >
                        {joiningRoomId === room.id ? 'Joining...' : 'Join'}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {closedRooms.length > 0 && (
              <section className="lobby__section lobby__section--closed">
                <h2 className="lobby__section-title">Closed Rooms</h2>
                <ul className="lobby__room-list lobby__room-list--closed" role="list">
                  {closedRooms.slice(0, 5).map((room) => (
                    <li key={room.id} className="lobby__room-card lobby__room-card--closed">
                      <div className="lobby__room-info">
                        <div className="lobby__room-id">Room {room.id.slice(0, 8)}&hellip;</div>
                        <div className="lobby__room-meta">
                          <span className="lobby__room-status lobby__room-status--closed">
                            Closed
                          </span>
                          <span className="lobby__room-created">
                            {room.closed_at ? formatDate(room.closed_at) : '—'}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  )
}
