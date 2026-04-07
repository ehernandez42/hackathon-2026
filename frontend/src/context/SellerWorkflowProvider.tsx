import { useCallback, useMemo, useState, type ReactNode } from 'react'
import type { CardLot, Room, RoomLogs } from '../types'
import { SellerWorkflowContext, type SellerWorkflowSnapshot } from './seller-workflow-context'

const STORAGE_KEY = 'seller-workflow'

const DEFAULT_STATE: SellerWorkflowSnapshot = {
  roomId: null,
  roomStatus: null,
  room: null,
  lots: [],
  logs: null,
  nextStep: null,
}

function readStoredState(): SellerWorkflowSnapshot {
  if (typeof window === 'undefined') return DEFAULT_STATE

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_STATE

    const parsed = JSON.parse(raw) as Partial<SellerWorkflowSnapshot>
    return {
      roomId: typeof parsed.roomId === 'string' ? parsed.roomId : null,
      roomStatus: parsed.roomStatus ?? null,
      room: (parsed.room as Room | null) ?? null,
      lots: Array.isArray(parsed.lots) ? (parsed.lots as CardLot[]) : [],
      logs: (parsed.logs as RoomLogs | null) ?? null,
      nextStep: typeof parsed.nextStep === 'string' ? parsed.nextStep : null,
    }
  } catch {
    return DEFAULT_STATE
  }
}

export function SellerWorkflowProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SellerWorkflowSnapshot>(() => readStoredState())

  const persistState = useCallback((nextState: SellerWorkflowSnapshot) => {
    setState(nextState)
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState))
    }
  }, [])

  const setWorkflowState = useCallback((partialState: Partial<SellerWorkflowSnapshot>) => {
    setState((currentState) => {
      const nextState = {
        ...currentState,
        ...partialState,
      }

      if (typeof window !== 'undefined') {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState))
      }

      return nextState
    })
  }, [])

  const resetWorkflowState = useCallback(() => {
    persistState(DEFAULT_STATE)
  }, [persistState])

  const value = useMemo(
    () => ({
      ...state,
      setWorkflowState,
      resetWorkflowState,
    }),
    [resetWorkflowState, setWorkflowState, state],
  )

  return (
    <SellerWorkflowContext.Provider value={value}>
      {children}
    </SellerWorkflowContext.Provider>
  )
}
