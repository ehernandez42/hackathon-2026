import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AudioContext } from './audio-context'

const SILENT_AUDIO_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAA=='

export function AudioProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [isAudioUnlocked, setIsAudioUnlocked] = useState(false)

  useEffect(() => {
    const audio = new Audio()
    audio.preload = 'auto'
    audioRef.current = audio

    return () => {
      audio.pause()
      audio.src = ''
      audioRef.current = null
    }
  }, [])

  const unlockAudio = useCallback(async () => {
    if (isAudioUnlocked) return true

    const audio = audioRef.current
    if (!audio) return false

    const previousMuted = audio.muted
    const previousSrc = audio.src

    try {
      audio.src = SILENT_AUDIO_DATA_URI
      audio.muted = true
      audio.currentTime = 0
      await audio.play()
      audio.pause()
      audio.currentTime = 0
      audio.removeAttribute('src')
      audio.load()
      audio.muted = previousMuted
      setIsAudioUnlocked(true)
      return true
    } catch (error) {
      audio.muted = previousMuted
      if (previousSrc) {
        audio.src = previousSrc
      } else {
        audio.removeAttribute('src')
        audio.load()
      }

      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        return false
      }

      console.warn('[Audio] Failed to unlock audio.', error)
      return false
    }
  }, [isAudioUnlocked])

  return (
    <AudioContext.Provider
      value={{
        isAudioUnlocked,
        unlockAudio,
        getAudioElement: () => audioRef.current,
      }}
    >
      {children}
    </AudioContext.Provider>
  )
}
