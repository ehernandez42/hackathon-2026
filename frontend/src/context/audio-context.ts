import { createContext } from 'react'

export interface AudioContextValue {
  isAudioUnlocked: boolean
  unlockAudio: () => Promise<boolean>
}

export const AudioContext = createContext<AudioContextValue | null>(null)
