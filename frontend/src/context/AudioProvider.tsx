import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AudioContext } from './audio-context'

const SILENT_AUDIO_DATA_URI =
  'data:audio/mp3;base64,//uQxAAAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAAFAAAGhgAATGF2YzU2LjI0AAAAAAAAAAAAAAAAJAAAAAAAAAAAAAAASW5mbwAAAA8AAAAFAAAGhgAA'

export function AudioProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [isAudioUnlocked, setIsAudioUnlocked] = useState(false)

  useEffect(() => {
    const audio = new Audio(SILENT_AUDIO_DATA_URI)
    audio.preload = 'auto'
    audio.muted = true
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

    try {
      audio.currentTime = 0
      await audio.play()
      audio.pause()
      audio.currentTime = 0
      setIsAudioUnlocked(true)
      return true
    } catch (error) {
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
      }}
    >
      {children}
    </AudioContext.Provider>
  )
}
