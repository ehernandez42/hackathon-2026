import { Link } from 'react-router-dom'
import { useSellerWorkflow } from '../context/useSellerWorkflow'
import { SELLER_WORKFLOW_STEPS } from './seller-workflow'
import { formatMoneyFromCents } from './seller-http'
import './SellerPages.css'

export function SellerDashboard() {
  const { room, lots, logs, nextStep } = useSellerWorkflow()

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
            Local seller state mirrors the latest room, lots, and closeout logs returned by the API.
          </p>
        </div>

        <div className="seller-dashboard-status__grid">
          <article className="seller-dashboard-status__card">
            <span className="seller-dashboard-status__label">Room</span>
            <strong>{room?.title ?? 'No room selected'}</strong>
            <span>Status: {room?.status ?? 'Not started'}</span>
          </article>
          <article className="seller-dashboard-status__card">
            <span className="seller-dashboard-status__label">Starting price</span>
            <strong>{formatMoneyFromCents(room?.starting_price_cents)}</strong>
            <span>Reserve {formatMoneyFromCents(room?.reserve_price_cents)}</span>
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
