import { useState, useEffect, useRef, type FormEvent } from 'react'
import type { BidHistoryEntry, RoomPhase } from '../types'
import './BidPanel.css'

interface BidPanelProps {
  currentBid: number
  auctionStatus: RoomPhase
  bidHistory: BidHistoryEntry[]
  rejectionReason: string | null
  onPlaceBid: (amount: number) => void
  onClearRejection: () => void
}

const QUICK_INCREMENTS = [10, 50, 100] as const

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatTime(timestamp: number): string {
  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(timestamp))
}

export function BidPanel({
  currentBid,
  auctionStatus,
  bidHistory,
  rejectionReason,
  onPlaceBid,
  onClearRejection,
}: BidPanelProps) {
  const [inputValue, setInputValue] = useState('')
  const isActive = auctionStatus === 'active'
  const historyRef = useRef<HTMLOListElement>(null)

  // Auto-scroll bid history to top when new bids arrive
  useEffect(() => {
    if (historyRef.current) {
      historyRef.current.scrollTop = 0
    }
  }, [bidHistory.length])

  // Auto-dismiss rejection toast after 4 seconds
  useEffect(() => {
    if (!rejectionReason) return
    const timer = setTimeout(onClearRejection, 4000)
    return () => clearTimeout(timer)
  }, [rejectionReason, onClearRejection])

  const handleQuickIncrement = (increment: number) => {
    const base = currentBid > 0 ? currentBid : 0
    onPlaceBid(base + increment)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const amount = parseFloat(inputValue)
    if (!isNaN(amount) && amount > 0) {
      onPlaceBid(amount)
      setInputValue('')
    }
  }

  return (
    <section className="bid-panel" aria-label="Bidding controls">
      {rejectionReason && (
        <div className="bid-panel__rejection" role="alert">
          <span>{rejectionReason}</span>
          <button
            type="button"
            className="bid-panel__rejection-close"
            onClick={onClearRejection}
            aria-label="Dismiss error"
          >
            &times;
          </button>
        </div>
      )}

      <div className="bid-panel__quick-bids">
        {QUICK_INCREMENTS.map((inc) => (
          <button
            key={inc}
            type="button"
            className="bid-panel__quick-btn"
            onClick={() => handleQuickIncrement(inc)}
            disabled={!isActive}
            aria-label={`Bid ${formatCurrency(currentBid + inc)}`}
          >
            +{formatCurrency(inc)}
          </button>
        ))}
      </div>

      <form className="bid-panel__form" onSubmit={handleSubmit} noValidate>
        <div className="bid-panel__input-group">
          <label htmlFor="bid-amount" className="bid-panel__label">
            Your bid
          </label>
          <div className="bid-panel__input-row">
            <span className="bid-panel__currency-symbol" aria-hidden="true">
              $
            </span>
            <input
              id="bid-amount"
              type="number"
              className="bid-panel__input"
              placeholder={String(currentBid > 0 ? currentBid + 1 : 1)}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              min={currentBid + 1}
              step="1"
              disabled={!isActive}
              aria-describedby={rejectionReason ? 'bid-error' : undefined}
            />
            <button
              type="submit"
              className="bid-panel__submit-btn"
              disabled={!isActive || inputValue === ''}
            >
              Place Bid
            </button>
          </div>
        </div>
      </form>

      <div className="bid-panel__history">
        <h4 className="bid-panel__history-title">Bid History</h4>
        {bidHistory.length === 0 ? (
          <p className="bid-panel__history-empty">No bids yet. Be the first!</p>
        ) : (
          <ol className="bid-panel__history-list" ref={historyRef} aria-label="Bid history">
            {bidHistory.map((entry, idx) => (
              <li
                key={`${entry.userId}-${entry.timestamp}`}
                className={`bid-panel__history-item ${idx === 0 ? 'bid-panel__history-item--latest' : ''}`}
              >
                <span className="bid-panel__history-user">{entry.username}</span>
                <span className="bid-panel__history-amount">
                  {formatCurrency(entry.amount)}
                </span>
                <span className="bid-panel__history-time" aria-label={formatTime(entry.timestamp)}>
                  {formatTime(entry.timestamp)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}
