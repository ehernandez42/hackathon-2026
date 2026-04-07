import { useEffect, useState } from 'react'
import { useAuth } from '../context/useAuth'
import { useSellerWorkflow } from '../context/useSellerWorkflow'
import { apiFetch } from '../lib/api-client'
import { apiPaths } from '../lib/api'
import type { Room } from '../types'
import { SellerPageFrame, SellerRoomPicker, SellerRoomSummary, SellerStatusNotice } from './SellerWorkflowShared'
import {
  getSellerErrorMessage,
  type SellerLogsResponse,
  type SellerRoomsResponse,
} from './seller-http'

export function SellerLogsPage() {
  const { token } = useAuth()
  const { roomId, room, logs, nextStep, setWorkflowState, resetWorkflowState } = useSellerWorkflow()
  const [rooms, setRooms] = useState<Room[]>([])
  const [selectedRoomId, setSelectedRoomId] = useState(roomId ?? '')
  const [isLoading, setIsLoading] = useState(true)
  const [isFetchingLogs, setIsFetchingLogs] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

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

        const closedRooms = (payload.rooms ?? []).filter((candidate) => candidate.status === 'closed')
        setRooms(closedRooms)
        setSelectedRoomId(roomId ?? closedRooms[0]?.id ?? '')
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

    async function loadLogs() {
      setIsFetchingLogs(true)
      try {
        const response = await apiFetch(apiPaths.rooms.logs(selectedRoomId), {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })
        const payload = (await response.json()) as SellerLogsResponse
        if (!response.ok || !payload.room) {
          setErrorMessage(getSellerErrorMessage(payload, 'Failed to fetch auction logs'))
          return
        }

        setWorkflowState({
          roomId: payload.room.id,
          roomStatus: payload.room.status,
          room: payload.room,
          logs: payload.data?.logs ?? null,
          nextStep: payload.next_step ?? null,
        })
      } catch {
        setErrorMessage('Network error while fetching logs.')
      } finally {
        setIsFetchingLogs(false)
      }
    }

    void loadLogs()
  }, [selectedRoomId, setWorkflowState, token])

  const selectedRoom = rooms.find((candidate) => candidate.id === selectedRoomId) ?? room ?? null

  return (
    <SellerPageFrame
      eyebrow="Step 5"
      title="Auction Logs"
      description="Fetch seller logs from GET /api/rooms/:roomId/logs and keep the closeout payload available after refresh."
    >
      <SellerStatusNotice>
        This view is driven from the backend `logs` payload, not inferred state. Refreshing the page re-fetches the closed-room logs over HTTP.
      </SellerStatusNotice>

      {errorMessage && <SellerStatusNotice tone="danger">{errorMessage}</SellerStatusNotice>}

      {isLoading ? (
        <SellerStatusNotice>Loading closed rooms…</SellerStatusNotice>
      ) : (
        <>
          <SellerRoomPicker
            label="Closed room"
            roomId={selectedRoomId}
            rooms={rooms}
            onChange={(event) => setSelectedRoomId(event.target.value)}
          />

          <SellerRoomSummary room={selectedRoom} nextStep={nextStep} />

          {isFetchingLogs ? (
            <SellerStatusNotice>Fetching logs…</SellerStatusNotice>
          ) : !logs ? (
            <SellerStatusNotice>No log payload loaded yet.</SellerStatusNotice>
          ) : (
            <section className="seller-detail__section" aria-labelledby="seller-log-summary">
              <div className="seller-detail__section-header">
                <h2 id="seller-log-summary" className="seller-detail__section-title">
                  Log summary
                </h2>
              </div>

              <dl className="seller-room-summary">
                <div>
                  <dt>Lots</dt>
                  <dd>{logs.lots.length}</dd>
                </div>
                <div>
                  <dt>Bids</dt>
                  <dd>{logs.bids.length}</dd>
                </div>
                <div>
                  <dt>Transcript entries</dt>
                  <dd>{logs.transcript.length}</dd>
                </div>
                <div>
                  <dt>Winning bid</dt>
                  <dd>{logs.room.winning_bid_id ?? 'No winner recorded'}</dd>
                </div>
              </dl>

              <div className="seller-log-text">
                <h3 className="seller-detail__section-title">Transcript</h3>
                <pre>{logs.transcript_full_text || 'No transcript text returned.'}</pre>
              </div>
            </section>
          )}

          <div className="seller-detail__actions">
            <button
              type="button"
              className="seller-detail__button seller-detail__button--secondary"
              onClick={resetWorkflowState}
            >
              Reset persisted workflow
            </button>
          </div>
        </>
      )}
    </SellerPageFrame>
  )
}
