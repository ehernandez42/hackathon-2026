import { Link } from 'react-router-dom'
import './SellerPages.css'

const SELLER_ACTIONS = [
  {
    title: 'Create Auction',
    description: 'Set up a new auction shell and prepare the event workspace.',
    to: '/seller/auctions/create',
  },
  {
    title: 'Add Card Lot',
    description: 'Attach collectible card lots and inventory details before going live.',
    to: '/seller/lots/add',
  },
  {
    title: 'Start Auction',
    description: 'Open the auction for bidding once the catalog and room are ready.',
    to: '/seller/auctions/start',
  },
  {
    title: 'End Auction',
    description: 'Close the auction cleanly and finalize the outcome for participants.',
    to: '/seller/auctions/end',
  },
  {
    title: 'Auction Logs',
    description: 'Review the event timeline, status changes, and seller-side activity.',
    to: '/seller/logs',
  },
] as const

export function SellerDashboard() {
  return (
    <main className="seller-page">
      <section className="seller-hero">
        <div className="seller-hero__eyebrow">Seller Workspace</div>
        <h1 className="seller-hero__title">Seller Dashboard</h1>
        <p className="seller-hero__description">
          Manage auction setup, lot intake, launch, closeout, and review from one flow.
        </p>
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
          {SELLER_ACTIONS.map((action, index) => (
            <li key={action.title} className="seller-flow__item">
              <Link to={action.to} className="seller-flow__card">
                <span className="seller-flow__step">Step {index + 1}</span>
                <span className="seller-flow__card-title">{action.title}</span>
                <span className="seller-flow__card-description">{action.description}</span>
                <span className="seller-flow__card-link">Open page</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </main>
  )
}
