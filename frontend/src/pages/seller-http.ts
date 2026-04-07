import type { CardLot, Room, RoomLogs } from '../types'

export interface SellerApiError {
  error?: string
  message?: string
  details?: Record<string, string[] | undefined>
}

export interface SellerWorkflowResponse<TData = Record<string, unknown>> {
  message?: string
  next_step?: string
  room?: Room
  data?: TData
  error?: string
}

export interface SellerRoomsResponse {
  rooms?: Room[]
  error?: string
}

export interface SellerLotsResponse {
  lots?: CardLot[]
  error?: string
}

export interface SellerLogsResponse {
  message?: string
  next_step?: string
  room?: Room
  data?: {
    logs?: RoomLogs
  }
  error?: string
}

export function getSellerErrorMessage(payload: SellerApiError, fallback: string) {
  if (payload.error) return payload.error

  const detailMessages = Object.values(payload.details ?? {})
    .flatMap((messages) => messages ?? [])
    .filter(Boolean)

  if (detailMessages.length > 0) {
    return detailMessages.join(' ')
  }

  return payload.message ?? fallback
}

export function formatMoneyFromCents(cents?: number | null) {
  if (typeof cents !== 'number') return 'Not set'

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(cents / 100)
}
