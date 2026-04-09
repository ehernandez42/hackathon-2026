import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useSellerWorkflow } from '../context/useSellerWorkflow'
import { apiFetch } from '../lib/api-client'
import { apiPaths } from '../lib/api'
import { SellerPageFrame, SellerRoomSummary, SellerStatusNotice } from './SellerWorkflowShared'
import { getSellerErrorMessage, type SellerWorkflowResponse } from './seller-http'

interface CreateRoomPayload {
  lots?: []
}

export function SellerAuctionCreatePage() {
  const navigate = useNavigate()
  const { token } = useAuth()
  const { room, nextStep, setWorkflowState } = useSellerWorkflow()
  const [title, setTitle] = useState(room?.title ?? '')
  const [description, setDescription] = useState(room?.description ?? '')
  const [startingPrice, setStartingPrice] = useState(
    room?.starting_price_cents ? (room.starting_price_cents / 100).toFixed(2) : '',
  )
  const [reservePrice, setReservePrice] = useState(
    room?.reserve_price_cents ? (room.reserve_price_cents / 100).toFixed(2) : '',
  )
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!token) return

    setIsSubmitting(true)
    setErrorMessage(null)
    setSuccessMessage(null)

    try {
      const response = await apiFetch(apiPaths.rooms.list(), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          starting_price: startingPrice,
          reserve_price: reservePrice,
        }),
      })

      const payload = (await response.json()) as SellerWorkflowResponse<CreateRoomPayload>
      if (!response.ok || !payload.room) {
        setErrorMessage(getSellerErrorMessage(payload, 'Failed to create auction room'))
        return
      }

      setWorkflowState({
        roomId: payload.room.id,
        roomStatus: payload.room.status,
        room: payload.room,
        lots: payload.data?.lots ?? [],
        logs: null,
        nextStep: payload.next_step ?? null,
      })
      setSuccessMessage(payload.message ?? 'Auction room created')
    } catch {
      setErrorMessage('Network error. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <SellerPageFrame
      eyebrow="Step 1"
      title="Create Auction Room"
      description="Create the auction shell through POST /api/rooms, then carry its room id through the seller workflow."
    >
      <SellerStatusNotice>
        Seller workflow uses the shared room API. Creation returns `next_step=add_lots`, and the room stays in `waiting` until activation.
      </SellerStatusNotice>

      {errorMessage && <SellerStatusNotice tone="danger">{errorMessage}</SellerStatusNotice>}
      {successMessage && <SellerStatusNotice tone="success">{successMessage}</SellerStatusNotice>}

      <form className="seller-form" onSubmit={handleSubmit}>
        <div className="seller-form__grid">
          <div className="seller-form__field">
            <label className="seller-form__label" htmlFor="auction-title">
              Title
            </label>
            <input
              id="auction-title"
              className="seller-form__input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Friday Premium Card Auction"
              required
              disabled={isSubmitting}
            />
          </div>

          <div className="seller-form__field">
            <label className="seller-form__label" htmlFor="auction-starting-price">
              Starting price
            </label>
            <input
              id="auction-starting-price"
              className="seller-form__input"
              value={startingPrice}
              onChange={(event) => setStartingPrice(event.target.value)}
              placeholder="50.00"
              inputMode="decimal"
              required
              disabled={isSubmitting}
            />
          </div>

          <div className="seller-form__field seller-form__field--full">
            <label className="seller-form__label" htmlFor="auction-description">
              Description
            </label>
            <textarea
              id="auction-description"
              className="seller-form__input seller-form__textarea"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Vintage baseball cards"
              rows={4}
              disabled={isSubmitting}
            />
          </div>

          <div className="seller-form__field">
            <label className="seller-form__label" htmlFor="auction-reserve-price">
              Reserve price (Minimum you are willing to sell this item for)
            </label>
            <input
              id="auction-reserve-price"
              className="seller-form__input"
              value={reservePrice}
              onChange={(event) => setReservePrice(event.target.value)}
              placeholder="100.00"
              inputMode="decimal"
              required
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
            {isSubmitting ? 'Creating…' : 'Create auction room'}
          </button>
          <Link to="/seller/lots/add" className="seller-detail__button seller-detail__button--secondary">
            Continue to lots
          </Link>
          <button
            type="button"
            className="seller-detail__button seller-detail__button--secondary"
            onClick={() => navigate('/seller/dashboard')}
          >
            Back to dashboard
          </button>
        </div>
      </form>

      <SellerRoomSummary room={room} nextStep={nextStep} />
    </SellerPageFrame>
  )
}
