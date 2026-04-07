import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useSellerWorkflow } from '../context/useSellerWorkflow'
import { apiFetch } from '../lib/api-client'
import { apiPaths } from '../lib/api'
import type { Bid, Room, RoomLogs } from '../types'
import { SellerPageFrame, SellerRoomPicker, SellerRoomSummary, SellerStatusNotice } from './SellerWorkflowShared'
import {
  getSellerErrorMessage,
  type SellerRoomsResponse,
  type SellerWorkflowResponse,
} from './seller-http'

interface RoomDetailPayload {
  room?: Room
  bids?: Bid[]
  data?: {
    bids?: Bid[]
  }
  error?: string
  message?: string
}

interface ClosePayload {
  logs?: RoomLogs
}

function extractBids(payload: RoomDetailPayload): Bid[] {
  return payload.data?.bids ?? payload.bids ?? []
}

export function SellerAuctionEndPage() {
  const { token } = useAuth()
  const { roomId, room, nextStep, setWorkflowState } = useSellerWorkflow()
  const [rooms, setRooms] = useState<Room[]>([])
  const [selectedRoomId, setSelectedRoomId] = useState(roomId ?? '')
  const [selectedWinningBidId, setSelectedWinningBidId] = useState('')
  const [bids, setBids] = useState<Bid[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingBids, setIsLoadingBids] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return

    async function loadRooms() {
      setIsLoading(true)
      try {
        const response = await apiFetch(apiPaths.rooms.mine(), {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })
        const payload = (await response.json()) as SellerRoomsResponse
        if (!response.ok) {
          setErrorMessage(getSellerErrorMessage(payload, 'Failed to load seller rooms'))
          return
        }

        const activeRooms = (payload.rooms ?? []).filter((candidate) => candidate.status === 'active')
        setRooms(activeRooms)
        setSelectedRoomId(roomId ?? activeRooms[0]?.id ?? '')
      } catch {
        setErrorMessage('Network error. Please try again.')
      } finally {
        setIsLoading(false)
      }
    }

    void loadRooms()
  }, [roomId, token])

  useEffect(() => {
    if (!token || !selectedRoomId) return

    async function loadRoomDetail() {
      setIsLoadingBids(true)
      try {
        const response = await apiFetch(apiPaths.rooms.detail(selectedRoomId), {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })
        const payload = (await response.json()) as RoomDetailPayload
        if (!response.ok) {
          setErrorMessage(getSellerErrorMessage(payload, 'Failed to load room state'))
          return
        }

        const nextRoom = payload.room ?? rooms.find((candidate) => candidate.id === selectedRoomId) ?? null
        if (nextRoom) {
          setWorkflowState({
            roomId: nextRoom.id,
            roomStatus: nextRoom.status,
            room: nextRoom,
          })
        }

        const nextBids = extractBids(payload)
        setBids(nextBids)
        setSelectedWinningBidId((currentBidId) => currentBidId || nextBids[0]?.id || '')
      } catch {
        setErrorMessage('Network error while loading bids.')
      } finally {
        setIsLoadingBids(false)
      }
    }

    void loadRoomDetail()
  }, [rooms, selectedRoomId, setWorkflowState, token])

  const selectedRoom = rooms.find((candidate) => candidate.id === selectedRoomId) ?? room ?? null

  const handleClose = async () => {
    if (!token || !selectedRoomId || !selectedWinningBidId) return

    setIsSubmitting(true)
    setErrorMessage(null)
    setSuccessMessage(null)

    try {
      const response = await apiFetch(apiPaths.rooms.close(selectedRoomId), {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          winning_bid_id: selectedWinningBidId,
        }),
      })
      const payload = (await response.json()) as SellerWorkflowResponse<ClosePayload>
      if (!response.ok || !payload.room) {
        setErrorMessage(getSellerErrorMessage(payload, 'Failed to close room'))
        return
      }

      setWorkflowState({
        roomId: payload.room.id,
        roomStatus: payload.room.status,
        room: payload.room,
        logs: payload.data?.logs ?? null,
        nextStep: payload.next_step ?? null,
      })
      setSuccessMessage(payload.message ?? 'Auction room closed')
    } catch {
      setErrorMessage('Network error. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <SellerPageFrame
      eyebrow="Step 4"
      title="Close Auction"
      description="Close the active room with a winning bid id, then persist the returned closeout logs for the final review step."
    >
      <SellerStatusNotice>
        Closing is only valid for active rooms. The backend returns 422 when the room is still waiting or already closed.
      </SellerStatusNotice>

      {errorMessage && <SellerStatusNotice tone="danger">{errorMessage}</SellerStatusNotice>}
      {successMessage && <SellerStatusNotice tone="success">{successMessage}</SellerStatusNotice>}

      {isLoading ? (
        <SellerStatusNotice>Loading active rooms…</SellerStatusNotice>
      ) : (
        <>
          <SellerRoomPicker
            label="Active room"
            roomId={selectedRoomId}
            rooms={rooms}
            onChange={(event) => setSelectedRoomId(event.target.value)}
          />

          <SellerRoomSummary room={selectedRoom} nextStep={nextStep} />

          <section className="seller-detail__section" aria-labelledby="seller-winning-bid">
            <div className="seller-detail__section-header">
              <h2 id="seller-winning-bid" className="seller-detail__section-title">
                Winning bid
              </h2>
              <p className="seller-detail__section-copy">
                Choose a winning bid id from the room detail response, or paste it manually if the backend does not expose bids in detail yet.
              </p>
            </div>

            {isLoadingBids ? (
              <SellerStatusNotice>Refreshing room detail…</SellerStatusNotice>
            ) : bids.length > 0 ? (
              <div className="seller-form__field">
                <label className="seller-form__label" htmlFor="winning-bid-id">
                  Winning bid id
                </label>
                <select
                  id="winning-bid-id"
                  className="seller-form__input seller-form__select"
                  value={selectedWinningBidId}
                  onChange={(event) => setSelectedWinningBidId(event.target.value)}
                >
                  {bids.map((bid) => (
                    <option key={bid.id} value={bid.id}>
                      {bid.amount} · participant {bid.participant_id.slice(0, 8)} · {bid.id.slice(0, 8)}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="seller-form__field">
                <label className="seller-form__label" htmlFor="winning-bid-id-manual">
                  Winning bid id
                </label>
                <input
                  id="winning-bid-id-manual"
                  className="seller-form__input"
                  value={selectedWinningBidId}
                  onChange={(event) => setSelectedWinningBidId(event.target.value)}
                  placeholder="Paste bid uuid"
                />
              </div>
            )}
          </section>

          <div className="seller-detail__actions">
            <button
              type="button"
              className="seller-detail__button seller-detail__button--primary"
              onClick={() => { void handleClose() }}
              disabled={isSubmitting || !selectedRoomId || !selectedWinningBidId}
            >
              {isSubmitting ? 'Closing…' : 'Close auction'}
            </button>
            <Link to="/seller/logs" className="seller-detail__button seller-detail__button--secondary">
              View logs
            </Link>
          </div>
        </>
      )}
    </SellerPageFrame>
  )
}
