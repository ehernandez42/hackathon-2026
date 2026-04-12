import { createContext } from 'react'

export interface AudioContextValue {
  isAudioUnlocked: boolean
  unlockAudio: () => Promise<boolean>
  getAudioElement: () => HTMLAudioElement | null
}

export const AudioContext = createContext<AudioContextValue | null>(null)
