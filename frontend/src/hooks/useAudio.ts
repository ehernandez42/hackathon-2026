import { useRef, useCallback, useState, useEffect, useEffectEvent } from 'react'
import { useSharedAudio } from '../context/useSharedAudio'

interface QueuedAudioItem {
  key: string
  url: string
}

interface UseAudioReturn {
  enqueueUrl: (url: string, dedupeKey?: string) => void
  isPlaying: boolean
  volume: number
  setVolume: (v: number) => void
  isMuted: boolean
  toggleMute: () => void
}

export function useAudio(): UseAudioReturn {
  const { isAudioUnlocked, unlockAudio } = useSharedAudio()
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const queueRef = useRef<QueuedAudioItem[]>([])
  const isProcessingRef = useRef(false)
  const recentlyQueuedKeysRef = useRef<string[]>([])
  const [isPlaying, setIsPlaying] = useState(false)
  const [volume, setVolumeState] = useState(1)
  const [isMuted, setIsMuted] = useState(false)

  useEffect(() => {
    const audio = new Audio()
    audio.preload = 'auto'
    audio.volume = volume
    audio.muted = isMuted
    audioRef.current = audio

    return () => {
      audio.pause()
      audio.src = ''
      audioRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!audioRef.current) return
    audioRef.current.volume = volume
  }, [volume])

  useEffect(() => {
    if (!audioRef.current) return
    audioRef.current.muted = isMuted
  }, [isMuted])

  const processQueue = useEffectEvent(async () => {
    const audio = audioRef.current
    if (!audio || isProcessingRef.current || queueRef.current.length === 0 || !isAudioUnlocked) {
      return
    }

    isProcessingRef.current = true
    setIsPlaying(true)

    while (queueRef.current.length > 0) {
      const next = queueRef.current[0]
      if (!next) break

      try {
        audio.src = next.url
        audio.currentTime = 0
        await audio.play()

        await new Promise<void>((resolve) => {
          const handleEnded = () => {
            audio.removeEventListener('ended', handleEnded)
            audio.removeEventListener('error', handleError)
            resolve()
          }
          const handleError = () => {
            console.warn('[Audio] Failed to play audio clip:', next.url)
            audio.removeEventListener('ended', handleEnded)
            audio.removeEventListener('error', handleError)
            resolve()
          }

          audio.addEventListener('ended', handleEnded, { once: true })
          audio.addEventListener('error', handleError, { once: true })
        })
        queueRef.current.shift()
      } catch (error) {
        if (error instanceof DOMException && error.name === 'NotAllowedError') {
          break
        }

        console.warn('[Audio] Failed to start audio clip:', next.url)
        queueRef.current.shift()
      }
    }

    isProcessingRef.current = false
    setIsPlaying(false)
  })

  useEffect(() => {
    const unlockAudioFromInteraction = async () => {
      const unlocked = await unlockAudio()
      if (unlocked) {
        void processQueue()
      }
    }

    const handleInteraction = () => {
      void unlockAudioFromInteraction()
    }

    window.addEventListener('pointerdown', handleInteraction, { passive: true })
    window.addEventListener('keydown', handleInteraction)

    return () => {
      window.removeEventListener('pointerdown', handleInteraction)
      window.removeEventListener('keydown', handleInteraction)
    }
  }, [processQueue, unlockAudio])

  useEffect(() => {
    if (isAudioUnlocked) {
      void processQueue()
    }
  }, [isAudioUnlocked, processQueue])

  const enqueueUrl = useCallback((url: string, dedupeKey?: string) => {
    const key = dedupeKey ?? url
    if (recentlyQueuedKeysRef.current.includes(key)) {
      return
    }

    recentlyQueuedKeysRef.current.push(key)
    if (recentlyQueuedKeysRef.current.length > 100) {
      recentlyQueuedKeysRef.current.shift()
    }

    queueRef.current.push({ key, url })
    void processQueue()
  }, [processQueue])

  const setVolume = useCallback(
    (v: number) => {
      const clamped = Math.max(0, Math.min(1, v))
      setVolumeState(clamped)
      if (audioRef.current) {
        audioRef.current.volume = clamped
      }
    },
    [],
  )

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev
      if (audioRef.current) {
        audioRef.current.muted = next
      }
      return next
    })
  }, [])

  return { enqueueUrl, isPlaying, volume, setVolume, isMuted, toggleMute }
}
