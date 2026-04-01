import type { ParticipantState } from '../types'
import './Participants.css'

interface ParticipantsProps {
  participants: ParticipantState[]
  highestBidderId: string | null
  currentUserId: string | null
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function Participants({ participants, highestBidderId, currentUserId }: ParticipantsProps) {
  return (
    <aside className="participants">
      <header className="participants__header">
        <h3 className="participants__title">Participants</h3>
        <span className="participants__count" aria-label={`${participants.length} online`}>
          {participants.length}
        </span>
      </header>

      {participants.length === 0 ? (
        <p className="participants__empty">No one has joined yet.</p>
      ) : (
        <ul className="participants__list" role="list">
          {participants.map((p) => {
            const isHighest = p.userId === highestBidderId
            const isSelf = p.userId === currentUserId

            return (
              <li
                key={p.userId}
                className={`participants__item ${isHighest ? 'participants__item--leading' : ''}`}
              >
                <div className="participants__avatar" aria-hidden="true">
                  {p.username.charAt(0).toUpperCase()}
                </div>
                <div className="participants__info">
                  <span className="participants__name">
                    {p.username}
                    {isSelf && (
                      <span className="participants__you-badge" aria-label="You">
                        You
                      </span>
                    )}
                  </span>
                  {p.lastBid !== undefined && (
                    <span
                      className={`participants__last-bid ${isHighest ? 'participants__last-bid--leading' : ''}`}
                      aria-label={`Last bid: ${formatCurrency(p.lastBid)}`}
                    >
                      {formatCurrency(p.lastBid)}
                    </span>
                  )}
                </div>
                {isHighest && (
                  <span className="participants__crown" aria-label="Highest bidder">
                    &#9733;
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </aside>
  )
}
