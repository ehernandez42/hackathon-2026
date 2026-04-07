import { createContext } from 'react'
import type { CardLot, Room, RoomLogs } from '../types'

export interface SellerWorkflowSnapshot {
  roomId: string | null
  roomStatus: Room['status'] | null
  room: Room | null
  lots: CardLot[]
  logs: RoomLogs | null
  nextStep: string | null
}

export interface SellerWorkflowContextValue extends SellerWorkflowSnapshot {
  setWorkflowState: (nextState: Partial<SellerWorkflowSnapshot>) => void
  resetWorkflowState: () => void
}

export const SellerWorkflowContext = createContext<SellerWorkflowContextValue | null>(null)
