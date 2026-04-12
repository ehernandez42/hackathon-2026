import { useContext } from 'react'
import { AudioContext, type AudioContextValue } from './audio-context'

export function useSharedAudio(): AudioContextValue {
  const ctx = useContext(AudioContext)
  if (!ctx) {
    throw new Error('useSharedAudio must be used inside <AudioProvider>')
  }
  return ctx
}
