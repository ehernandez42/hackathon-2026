import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useSellerWorkflow } from '../context/useSellerWorkflow'
import { apiFetch } from '../lib/api-client'
import { apiPaths } from '../lib/api'
import type { Room } from '../types'
import { SellerPageFrame, SellerRoomPicker, SellerRoomSummary, SellerStatusNotice } from './SellerWorkflowShared'
import {
  getSellerErrorMessage,
  type SellerLotsResponse,
  type SellerRoomsResponse,
  type SellerWorkflowResponse,
} from './seller-http'

interface ActivatePayload {
  lots?: SellerLotsResponse['lots']
}

export function SellerAuctionStartPage() {
  const { token } = useAuth()
  const { roomId, room, lots, nextStep, setWorkflowState } = useSellerWorkflow()
  const [rooms, setRooms] = useState<Room[]>([])
  const [selectedRoomId, setSelectedRoomId] = useState(roomId ?? '')
  const [isLoading, setIsLoading] = useState(true)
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

        const waitingRooms = (payload.rooms ?? []).filter((candidate) => candidate.status === 'waiting')
        setRooms(waitingRooms)
        setSelectedRoomId(roomId ?? waitingRooms[0]?.id ?? '')
      } catch {
        setErrorMessage('Network error. Please try again.')
      } finally {
        setIsLoading(false)
      }
    }

    void loadRooms()
  }, [roomId, token])

  const selectedRoom = rooms.find((candidate) => candidate.id === selectedRoomId) ?? room ?? null

  const handleActivate = async () => {
    if (!token || !selectedRoomId) return

    setIsSubmitting(true)
    setErrorMessage(null)
    setSuccessMessage(null)

    try {
      const response = await apiFetch(apiPaths.rooms.activate(selectedRoomId), {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
      const payload = (await response.json()) as SellerWorkflowResponse<ActivatePayload>
      if (!response.ok || !payload.room) {
        setErrorMessage(getSellerErrorMessage(payload, 'Failed to activate room'))
        return
      }

      setWorkflowState({
        roomId: payload.room.id,
        roomStatus: payload.room.status,
        room: payload.room,
        lots: payload.data?.lots ?? lots,
        nextStep: payload.next_step ?? null,
      })
      setSuccessMessage(payload.message ?? 'Auction room activated')
    } catch {
      setErrorMessage('Network error. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <SellerPageFrame
      eyebrow="Step 3"
      title="Activate Auction"
      description="Start the auction with PATCH /api/rooms/:roomId/activate once the waiting room contains at least one lot."
    >
      <SellerStatusNotice>
        Activation stays on HTTP. `/api/ws` remains for live room updates after the room is active.
      </SellerStatusNotice>

      {errorMessage && <SellerStatusNotice tone="danger">{errorMessage}</SellerStatusNotice>}
      {successMessage && <SellerStatusNotice tone="success">{successMessage}</SellerStatusNotice>}

      {isLoading ? (
        <SellerStatusNotice>Loading waiting rooms…</SellerStatusNotice>
      ) : (
        <>
          <SellerRoomPicker
            label="Waiting room"
            roomId={selectedRoomId}
            rooms={rooms}
            onChange={(event) => setSelectedRoomId(event.target.value)}
          />

          <SellerRoomSummary room={selectedRoom} nextStep={nextStep} />

          <section className="seller-detail__section" aria-labelledby="seller-activation-readiness">
            <div className="seller-detail__section-header">
              <h2 id="seller-activation-readiness" className="seller-detail__section-title">
                Readiness check
              </h2>
            </div>

            <ul className="seller-detail__checklist">
              <li className="seller-detail__checklist-item">
                Room status: <strong>{selectedRoom?.status ?? 'No room selected'}</strong>
              </li>
              <li className="seller-detail__checklist-item">
                Persisted lots: <strong>{lots.length}</strong>
              </li>
              <li className="seller-detail__checklist-item">
                Backend rule: activation requires at least one lot.
              </li>
            </ul>
          </section>

          <div className="seller-detail__actions">
            <button
              type="button"
              className="seller-detail__button seller-detail__button--primary"
              onClick={() => { void handleActivate() }}
              disabled={isSubmitting || !selectedRoomId}
            >
              {isSubmitting ? 'Activating…' : 'Activate auction'}
            </button>
            <Link to="/seller/auctions/end" className="seller-detail__button seller-detail__button--secondary">
              Continue to closeout
            </Link>
          </div>
        </>
      )}
    </SellerPageFrame>
  )
}
