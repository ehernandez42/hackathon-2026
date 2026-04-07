import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useSellerWorkflow } from '../context/useSellerWorkflow'
import { apiFetch } from '../lib/api-client'
import { apiPaths } from '../lib/api'
import type { CardLot, Room } from '../types'
import { SellerPageFrame, SellerRoomPicker, SellerRoomSummary, SellerStatusNotice } from './SellerWorkflowShared'
import {
  getSellerErrorMessage,
  type SellerLotsResponse,
  type SellerRoomsResponse,
  type SellerWorkflowResponse,
} from './seller-http'

interface AddLotPayload {
  lot?: CardLot
  lots?: CardLot[]
}

function mergeLots(currentLots: CardLot[], payload?: AddLotPayload) {
  if (Array.isArray(payload?.lots)) {
    return payload.lots
  }

  if (!payload?.lot) {
    return currentLots
  }

  const nextLots = currentLots.filter((lot) => lot.id !== payload.lot?.id)
  nextLots.push(payload.lot)
  return nextLots
}

export function SellerLotAddPage() {
  const { token } = useAuth()
  const { roomId, room, lots, nextStep, setWorkflowState } = useSellerWorkflow()
  const [rooms, setRooms] = useState<Room[]>([])
  const [selectedRoomId, setSelectedRoomId] = useState(roomId ?? '')
  const [isLoadingRooms, setIsLoadingRooms] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [playerName, setPlayerName] = useState('')
  const [cardSet, setCardSet] = useState('')
  const [year, setYear] = useState('')
  const [cardNumber, setCardNumber] = useState('')
  const [grader, setGrader] = useState('')
  const [grade, setGrade] = useState('')
  const [notes, setNotes] = useState('')
  const [reservePrice, setReservePrice] = useState('')

  useEffect(() => {
    if (!token) return

    async function loadRooms() {
      setIsLoadingRooms(true)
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

        const sellerRooms = payload.rooms ?? []
        const waitingRooms = sellerRooms.filter((candidate) => candidate.status === 'waiting')
        setRooms(waitingRooms)

        const fallbackRoomId = roomId ?? waitingRooms[0]?.id ?? ''
        setSelectedRoomId(fallbackRoomId)

        const activeRoom = waitingRooms.find((candidate) => candidate.id === fallbackRoomId) ?? null
        if (activeRoom) {
          setWorkflowState({
            roomId: activeRoom.id,
            roomStatus: activeRoom.status,
            room: activeRoom,
          })
        }
      } catch {
        setErrorMessage('Network error. Please refresh and try again.')
      } finally {
        setIsLoadingRooms(false)
      }
    }

    void loadRooms()
  }, [roomId, setWorkflowState, token])

  useEffect(() => {
    if (!token || !selectedRoomId) return

    async function loadLots() {
      try {
        const response = await apiFetch(apiPaths.rooms.lots(selectedRoomId), {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })
        const payload = (await response.json()) as SellerLotsResponse
        if (!response.ok) return

        setWorkflowState({
          lots: payload.lots ?? [],
        })
      } catch {
        // Keep the page usable even if the lot refresh fails.
      }
    }

    void loadLots()
  }, [selectedRoomId, setWorkflowState, token])

  const selectedRoom = rooms.find((candidate) => candidate.id === selectedRoomId) ?? room ?? null

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!token || !selectedRoomId) return

    setIsSubmitting(true)
    setErrorMessage(null)
    setSuccessMessage(null)

    try {
      const response = await apiFetch(apiPaths.rooms.lots(selectedRoomId), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          player_name: playerName.trim(),
          card_set: cardSet.trim(),
          year: Number(year),
          card_number: cardNumber.trim(),
          grader: grader.trim(),
          grade: grade.trim(),
          notes: notes.trim(),
          reserve_price: reservePrice,
        }),
      })
      const payload = (await response.json()) as SellerWorkflowResponse<AddLotPayload>
      if (!response.ok || !payload.room) {
        setErrorMessage(getSellerErrorMessage(payload, 'Failed to add lot'))
        return
      }

      setWorkflowState({
        roomId: payload.room.id,
        roomStatus: payload.room.status,
        room: payload.room,
        lots: mergeLots(lots, payload.data),
        nextStep: payload.next_step ?? null,
      })
      setSuccessMessage(payload.message ?? 'Lot added to auction room')
      setTitle('')
      setPlayerName('')
      setCardSet('')
      setYear('')
      setCardNumber('')
      setGrader('')
      setGrade('')
      setNotes('')
      setReservePrice('')
    } catch {
      setErrorMessage('Network error. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <SellerPageFrame
      eyebrow="Step 2"
      title="Add Card Lots"
      description="Add one or more card lots with the backend card schema while the room stays in waiting status."
    >
      <SellerStatusNotice>
        “Add item” maps to card-lot creation. The backend accepts card-specific fields only, and adding lots after activation returns a 422.
      </SellerStatusNotice>

      {errorMessage && <SellerStatusNotice tone="danger">{errorMessage}</SellerStatusNotice>}
      {successMessage && <SellerStatusNotice tone="success">{successMessage}</SellerStatusNotice>}

      {isLoadingRooms ? (
        <SellerStatusNotice>Loading your waiting rooms…</SellerStatusNotice>
      ) : (
        <>
          <SellerRoomPicker
            label="Auction room"
            roomId={selectedRoomId}
            rooms={rooms}
            onChange={(event) => {
              setSelectedRoomId(event.target.value)
              const nextRoom = rooms.find((candidate) => candidate.id === event.target.value) ?? null
              if (nextRoom) {
                setWorkflowState({
                  roomId: nextRoom.id,
                  roomStatus: nextRoom.status,
                  room: nextRoom,
                  nextStep: nextStep ?? 'activate_room',
                })
              }
            }}
          />

          {!selectedRoomId ? (
            <SellerStatusNotice tone="danger">
              Create a waiting room first, or choose one of your existing waiting rooms before adding lots.
            </SellerStatusNotice>
          ) : (
            <form className="seller-form" onSubmit={handleSubmit}>
              <div className="seller-form__grid">
                <div className="seller-form__field">
                  <label className="seller-form__label" htmlFor="lot-title">
                    Lot title
                  </label>
                  <input
                    id="lot-title"
                    className="seller-form__input"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="1952 Topps Mickey Mantle PSA 3"
                    required
                    disabled={isSubmitting}
                  />
                </div>

                <div className="seller-form__field">
                  <label className="seller-form__label" htmlFor="lot-player-name">
                    Player name
                  </label>
                  <input
                    id="lot-player-name"
                    className="seller-form__input"
                    value={playerName}
                    onChange={(event) => setPlayerName(event.target.value)}
                    placeholder="Mickey Mantle"
                    required
                    disabled={isSubmitting}
                  />
                </div>

                <div className="seller-form__field">
                  <label className="seller-form__label" htmlFor="lot-card-set">
                    Card set
                  </label>
                  <input
                    id="lot-card-set"
                    className="seller-form__input"
                    value={cardSet}
                    onChange={(event) => setCardSet(event.target.value)}
                    placeholder="1952 Topps"
                    required
                    disabled={isSubmitting}
                  />
                </div>

                <div className="seller-form__field">
                  <label className="seller-form__label" htmlFor="lot-year">
                    Year
                  </label>
                  <input
                    id="lot-year"
                    className="seller-form__input"
                    value={year}
                    onChange={(event) => setYear(event.target.value)}
                    placeholder="1952"
                    inputMode="numeric"
                    required
                    disabled={isSubmitting}
                  />
                </div>

                <div className="seller-form__field">
                  <label className="seller-form__label" htmlFor="lot-card-number">
                    Card number
                  </label>
                  <input
                    id="lot-card-number"
                    className="seller-form__input"
                    value={cardNumber}
                    onChange={(event) => setCardNumber(event.target.value)}
                    placeholder="311"
                    required
                    disabled={isSubmitting}
                  />
                </div>

                <div className="seller-form__field">
                  <label className="seller-form__label" htmlFor="lot-grader">
                    Grader
                  </label>
                  <input
                    id="lot-grader"
                    className="seller-form__input"
                    value={grader}
                    onChange={(event) => setGrader(event.target.value)}
                    placeholder="PSA"
                    required
                    disabled={isSubmitting}
                  />
                </div>

                <div className="seller-form__field">
                  <label className="seller-form__label" htmlFor="lot-grade">
                    Grade
                  </label>
                  <input
                    id="lot-grade"
                    className="seller-form__input"
                    value={grade}
                    onChange={(event) => setGrade(event.target.value)}
                    placeholder="3"
                    required
                    disabled={isSubmitting}
                  />
                </div>

                <div className="seller-form__field">
                  <label className="seller-form__label" htmlFor="lot-reserve-price">
                    Lot reserve
                  </label>
                  <input
                    id="lot-reserve-price"
                    className="seller-form__input"
                    value={reservePrice}
                    onChange={(event) => setReservePrice(event.target.value)}
                    placeholder="5000.00"
                    inputMode="decimal"
                    required
                    disabled={isSubmitting}
                  />
                </div>

                <div className="seller-form__field seller-form__field--full">
                  <label className="seller-form__label" htmlFor="lot-notes">
                    Notes
                  </label>
                  <textarea
                    id="lot-notes"
                    className="seller-form__input seller-form__textarea"
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Centered well for grade"
                    rows={4}
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              <div className="seller-detail__actions">
                <button
                  type="submit"
                  className="seller-detail__button seller-detail__button--primary"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Adding…' : 'Add card lot'}
                </button>
                <Link to="/seller/auctions/start" className="seller-detail__button seller-detail__button--secondary">
                  Continue to activation
                </Link>
              </div>
            </form>
          )}
        </>
      )}

      <SellerRoomSummary room={selectedRoom} nextStep={nextStep} />

      <section className="seller-detail__section" aria-labelledby="seller-lot-list">
        <div className="seller-detail__section-header">
          <h2 id="seller-lot-list" className="seller-detail__section-title">
            Persisted lots
          </h2>
          <p className="seller-detail__section-copy">
            The page stores the latest lot list locally so the seller flow survives refreshes.
          </p>
        </div>

        {lots.length === 0 ? (
          <SellerStatusNotice>No lots staged yet.</SellerStatusNotice>
        ) : (
          <ul className="seller-lot-list">
            {lots.map((lot) => (
              <li key={lot.id} className="seller-lot-list__item">
                <strong>{lot.title}</strong>
                <span>
                  {[lot.player_name, lot.card_set, lot.grade].filter(Boolean).join(' · ')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </SellerPageFrame>
  )
}
