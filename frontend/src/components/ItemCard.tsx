import type { AuctionItem } from '../types'
import './ItemCard.css'

interface ItemCardProps {
  item: AuctionItem
}

export function ItemCard({ item }: ItemCardProps) {
  return (
    <article className="item-card">
      {item.imageUrl ? (
        <div className="item-card__image-wrapper">
          <img
            src={item.imageUrl}
            alt={item.name}
            className="item-card__image"
          />
        </div>
      ) : (
        <div className="item-card__image-placeholder" aria-hidden="true">
          <svg
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <rect width="64" height="64" rx="8" fill="currentColor" opacity="0.08" />
            <path
              d="M20 44l10-14 7 9 5-6 10 11H20z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
              fill="none"
              opacity="0.4"
            />
            <circle cx="40" cy="24" r="4" stroke="currentColor" strokeWidth="1.5" opacity="0.4" />
          </svg>
        </div>
      )}
      <div className="item-card__body">
        <h2 className="item-card__name">{item.name}</h2>
        <p className="item-card__description">{item.description}</p>
      </div>
    </article>
  )
}
