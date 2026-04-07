import { Link } from 'react-router-dom'
import type { SellerWorkflowStep } from './seller-workflow'
import './SellerPages.css'

interface SellerTaskPageProps {
  step: SellerWorkflowStep
}

export function SellerTaskPage({ step }: SellerTaskPageProps) {
  return (
    <main className="seller-page seller-page--detail">
      <section className="seller-detail">
        <div className="seller-detail__breadcrumbs">
          <Link to="/seller/dashboard" className="seller-detail__back-link">
            Seller Dashboard
          </Link>
          <span className="seller-detail__divider">/</span>
          <span>{step.title}</span>
        </div>

        <div className="seller-detail__panel">
          <div className="seller-detail__tag">Seller Action Step</div>
          <h1 className="seller-detail__title">{step.title}</h1>
          <p className="seller-detail__description">{step.description}</p>

          <div className="seller-detail__notice">
            {step.outcome}
          </div>

          <section className="seller-detail__section" aria-labelledby="seller-task-checklist">
            <div className="seller-detail__section-header">
              <h2 id="seller-task-checklist" className="seller-detail__section-title">
                Action checklist
              </h2>
              <p className="seller-detail__section-copy">
                Use these concrete steps to move the auction forward from this stage.
              </p>
            </div>

            <ol className="seller-detail__checklist">
              {step.checklist.map((item) => (
                <li key={item} className="seller-detail__checklist-item">
                  {item}
                </li>
              ))}
            </ol>
          </section>

          <div className="seller-detail__actions">
            {step.actions.map((action) => (
              <Link
                key={`${step.title}-${action.label}`}
                to={action.to}
                className={`seller-detail__button seller-detail__button--${action.variant ?? 'secondary'}`}
              >
                {action.label}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}
