import type { RoomPhase } from '../types'
import './Countdown.css'

interface CountdownProps {
  timeRemaining: number
  status: RoomPhase
}

const URGENCY_THRESHOLD_SECONDS = 10

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function Countdown({ timeRemaining, status }: CountdownProps) {
  const isUrgent = status === 'active' && timeRemaining <= URGENCY_THRESHOLD_SECONDS

  const statusLabel: Record<RoomPhase, string> = {
    waiting: 'Waiting to start',
    active: 'Auction live',
    ended: 'Auction ended',
  }

  return (
    <div
      className={`countdown ${isUrgent ? 'countdown--urgent' : ''} countdown--${status}`}
      role="timer"
      aria-live="polite"
      aria-label={`Time remaining: ${formatTime(timeRemaining)}`}
    >
      <span className="countdown__status-label">{statusLabel[status]}</span>
      <span className="countdown__time">
        {status === 'ended' ? 'SOLD' : formatTime(timeRemaining)}
      </span>
      {isUrgent && (
        <span className="countdown__urgency-label" aria-hidden="true">
          Going once, going twice...
        </span>
      )}
    </div>
  )
}
