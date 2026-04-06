import { Link } from 'react-router-dom'
import './SellerPages.css'

interface SellerTaskPageProps {
  title: string
  description: string
  nextStepLabel?: string
  nextStepHref?: string
}

export function SellerTaskPage({
  title,
  description,
  nextStepLabel,
  nextStepHref,
}: SellerTaskPageProps) {
  return (
    <main className="seller-page seller-page--detail">
      <section className="seller-detail">
        <div className="seller-detail__breadcrumbs">
          <Link to="/seller/dashboard" className="seller-detail__back-link">
            Seller Dashboard
          </Link>
          <span className="seller-detail__divider">/</span>
          <span>{title}</span>
        </div>

        <div className="seller-detail__panel">
          <div className="seller-detail__tag">Frontend placeholder</div>
          <h1 className="seller-detail__title">{title}</h1>
          <p className="seller-detail__description">{description}</p>

          <div className="seller-detail__notice">
            This page is wired and protected on the frontend. The backend agent can now connect
            the real seller actions, API calls, and persistence.
          </div>

          <div className="seller-detail__actions">
            <Link to="/seller/dashboard" className="seller-detail__button seller-detail__button--secondary">
              Back to dashboard
            </Link>
            {nextStepHref && nextStepLabel ? (
              <Link to={nextStepHref} className="seller-detail__button seller-detail__button--primary">
                Next: {nextStepLabel}
              </Link>
            ) : null}
          </div>
        </div>
      </section>
    </main>
  )
}
