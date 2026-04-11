import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useSellerWorkflow } from '../context/useSellerWorkflow'
import { apiFetch } from '../lib/api-client'
import { apiPaths } from '../lib/api'
import type { Room } from '../types'
import { SELLER_WORKFLOW_STEPS } from './seller-workflow'
import { formatMoneyFromCents, getSellerErrorMessage, type SellerRoomsResponse } from './seller-http'
import './SellerPages.css'

function getRoomRecency(room: Room) {
  return new Date(room.updated_at ?? room.closed_at ?? room.created_at).getTime()
}

export function SellerDashboard() {
  const navigate = useNavigate()
  const { token, logout } = useAuth()
  const { room, roomId, lots, logs, nextStep, setWorkflowState } = useSellerWorkflow()
  const [latestRoom, setLatestRoom] = useState<Room | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return

    let isCancelled = false

    async function loadLatestRoom() {
      try {
        const response = await apiFetch(apiPaths.rooms.mine(), {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        if (response.status === 401) {
          logout()
          navigate('/')
          return
        }

        const payload = (await response.json()) as SellerRoomsResponse
        if (!response.ok) {
          if (!isCancelled) {
            setErrorMessage(getSellerErrorMessage(payload, 'Failed to load seller rooms'))
          }
          return
        }

        const freshestRoom =
          [...(payload.rooms ?? [])].sort((left, right) => getRoomRecency(right) - getRoomRecency(left))[0] ?? null

        if (isCancelled) return

        setLatestRoom(freshestRoom)
        setErrorMessage(null)

        if (!freshestRoom) return

        setWorkflowState({
          roomId: freshestRoom.id,
          roomStatus: freshestRoom.status,
          room: freshestRoom,
        })
      } catch {
        if (!isCancelled) {
          setErrorMessage('Network error. Please refresh.')
        }
      }
    }

    void loadLatestRoom()

    return () => {
      isCancelled = true
    }
  }, [token, logout, navigate, roomId, setWorkflowState])

  const displayedRoom = useMemo(() => latestRoom ?? room, [latestRoom, room])

  return (
    <main className="seller-page">
      <section className="seller-hero">
        <div className="seller-hero__eyebrow">Seller Workspace</div>
        <h1 className="seller-hero__title">Seller Dashboard</h1>
        <p className="seller-hero__description">
          Manage auction setup, lot intake, launch, closeout, and review from one flow.
        </p>
      </section>

      <section className="seller-dashboard-status" aria-labelledby="seller-status-heading">
        <div className="seller-flow__header">
          <h2 id="seller-status-heading" className="seller-flow__title">
            Most Current Auction
          </h2>
          <p className="seller-flow__subtitle">
            Seller state is refreshed from the latest room returned by the API.
          </p>
        </div>

        {errorMessage && <p className="seller-flow__subtitle">{errorMessage}</p>}

        <div className="seller-dashboard-status__grid">
          <article className="seller-dashboard-status__card">
            <span className="seller-dashboard-status__label">Room</span>
            <strong>{displayedRoom?.title ?? 'No room selected'}</strong>
            <span>Status: {displayedRoom?.status ?? 'Not started'}</span>
          </article>
          <article className="seller-dashboard-status__card">
            <span className="seller-dashboard-status__label">Starting price</span>
            <strong>{formatMoneyFromCents(displayedRoom?.starting_price_cents)}</strong>
            <span>Reserve {formatMoneyFromCents(displayedRoom?.reserve_price_cents)}</span>
          </article>
          <article className="seller-dashboard-status__card">
            <span className="seller-dashboard-status__label">Persisted lots</span>
            <strong>{lots.length}</strong>
            <span>Next Step: {nextStep ?? 'No next step yet'}</span>
          </article>
          <article className="seller-dashboard-status__card">
            <span className="seller-dashboard-status__label">Closeout logs</span>
            <strong>{logs ? 'Loaded' : 'Pending'}</strong>
            <span>{logs ? `${logs.bids.length} bids captured` : 'Fetch after closure'}</span>
          </article>
        </div>
      </section>

      <section className="seller-flow" aria-labelledby="seller-flow-heading">
        <div className="seller-flow__header">
          <h2 id="seller-flow-heading" className="seller-flow__title">
            Auction workflow
          </h2>
          <p className="seller-flow__subtitle">
            Complete these actions in sequence to move an auction from setup to logs.
          </p>
        </div>

        <ol className="seller-flow__list">
          {SELLER_WORKFLOW_STEPS.map((action, index) => (
            <li key={action.title} className="seller-flow__item">
              <Link to={action.to} className="seller-flow__card">
                <span className="seller-flow__step">Step {index + 1}</span>
                <span className="seller-flow__card-title">{action.title}</span>
                <span className="seller-flow__card-description">{action.description}</span>
                <span className="seller-flow__card-meta">{action.checklist.length} actions queued</span>
                <span className="seller-flow__card-link">Open step</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </main>
  )
}
