import type { ChangeEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Room } from '../types'
import { formatMoneyFromCents } from './seller-http'

interface SellerPageFrameProps {
  eyebrow: string
  title: string
  description: string
  children: ReactNode
}

export function SellerPageFrame({ eyebrow, title, description, children }: SellerPageFrameProps) {
  return (
    <main className="seller-page seller-page--detail">
      <section className="seller-detail seller-detail--workflow">
        <div className="seller-detail__breadcrumbs">
          <Link to="/seller/dashboard" className="seller-detail__back-link">
            Seller Dashboard
          </Link>
        </div>

        <div className="seller-detail__panel">
          <div className="seller-detail__tag">{eyebrow}</div>
          <h1 className="seller-detail__title">{title}</h1>
          <p className="seller-detail__description">{description}</p>
          {children}
        </div>
      </section>
    </main>
  )
}

interface SellerStatusNoticeProps {
  tone?: 'neutral' | 'danger' | 'success'
  children: ReactNode
}

export function SellerStatusNotice({ tone = 'neutral', children }: SellerStatusNoticeProps) {
  return <div className={`seller-detail__notice seller-detail__notice--${tone}`}>{children}</div>
}

interface SellerRoomSummaryProps {
  room: Room | null
  nextStep?: string | null
}

export function SellerRoomSummary({ room, nextStep }: SellerRoomSummaryProps) {
  if (!room) return null

  return (
    <section className="seller-detail__section" aria-labelledby="seller-room-summary">
      <div className="seller-detail__section-header">
        <h2 id="seller-room-summary" className="seller-detail__section-title">
          Current room
        </h2>
      </div>

      <dl className="seller-room-summary">
        <div>
          <dt>Title</dt>
          <dd>{room.title ?? 'Untitled room'}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>{room.status}</dd>
        </div>
        <div>
          <dt>Starting price</dt>
          <dd>{formatMoneyFromCents(room.starting_price_cents)}</dd>
        </div>
        <div>
          <dt>Reserve price</dt>
          <dd>{formatMoneyFromCents(room.reserve_price_cents)}</dd>
        </div>
        <div>
          <dt>Bids</dt>
          <dd>{room.bid_count ?? 0}</dd>
        </div>
        <div>
          <dt>Next step</dt>
          <dd>{nextStep ?? 'Not provided'}</dd>
        </div>
      </dl>
    </section>
  )
}

interface SellerRoomPickerProps {
  label: string
  roomId: string
  rooms: Room[]
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void
}

export function SellerRoomPicker({ label, roomId, rooms, onChange }: SellerRoomPickerProps) {
  if (rooms.length === 0) return null

  return (
    <div className="seller-form__field">
      <label className="seller-form__label" htmlFor="room-selector">
        {label}
      </label>
      <select
        id="room-selector"
        className="seller-form__input seller-form__select"
        value={roomId}
        onChange={onChange}
      >
        <option value="">Select a room</option>
        {rooms.map((room) => (
          <option key={room.id} value={room.id}>
            {(room.title ?? 'Untitled room')} ({room.status})
          </option>
        ))}
      </select>
    </div>
  )
}
