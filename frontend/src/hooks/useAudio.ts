import { useRef, useCallback, useState, useEffect, useEffectEvent } from 'react'
import { useSharedAudio } from '../context/useSharedAudio'

interface QueuedAudioItem {
  key: string
  url: string
  priority: number
  stateVersion: number
}

interface UseAudioReturn {
  enqueueUrl: (input: { url: string; dedupeKey?: string; priority?: number; stateVersion?: number }) => void
  interruptAndPlay: (input: { url: string; dedupeKey?: string; priority?: number; stateVersion?: number }) => void
  cancelUpToStateVersion: (stateVersion: number) => void
  isPlaying: boolean
  currentPriority: number
  volume: number
  setVolume: (v: number) => void
  isMuted: boolean
  toggleMute: () => void
}

export function useAudio(): UseAudioReturn {
  const { isAudioUnlocked, unlockAudio, getAudioElement } = useSharedAudio()
  const queueRef = useRef<QueuedAudioItem[]>([])
  const isProcessingRef = useRef(false)
  const recentlyQueuedKeysRef = useRef<string[]>([])
  const currentItemRef = useRef<QueuedAudioItem | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentPriority, setCurrentPriority] = useState(0)
  const [volume, setVolumeState] = useState(1)
  const [isMuted, setIsMuted] = useState(false)

  useEffect(() => {
    const audio = getAudioElement()
    if (!audio) return
    audio.volume = volume
  }, [getAudioElement, volume])

  useEffect(() => {
    const audio = getAudioElement()
    if (!audio) return
    audio.muted = isMuted
  }, [getAudioElement, isMuted])

  const processQueue = useEffectEvent(async () => {
    const audio = getAudioElement()
    if (!audio || isProcessingRef.current || queueRef.current.length === 0 || !isAudioUnlocked) {
      return
    }

    isProcessingRef.current = true
    setIsPlaying(true)

    while (queueRef.current.length > 0) {
      const next = queueRef.current[0]
      if (!next) break

      try {
        currentItemRef.current = next
        setCurrentPriority(next.priority)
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
        currentItemRef.current = null
        setCurrentPriority(0)
      } catch (error) {
        if (error instanceof DOMException && error.name === 'NotAllowedError') {
          break
        }

        console.warn('[Audio] Failed to start audio clip:', next.url)
        queueRef.current.shift()
        currentItemRef.current = null
        setCurrentPriority(0)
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

  const enqueueUrl = useCallback((input: { url: string; dedupeKey?: string; priority?: number; stateVersion?: number }) => {
    const key = input.dedupeKey ?? input.url
    if (recentlyQueuedKeysRef.current.includes(key)) {
      return
    }

    recentlyQueuedKeysRef.current.push(key)
    if (recentlyQueuedKeysRef.current.length > 100) {
      recentlyQueuedKeysRef.current.shift()
    }

    queueRef.current.push({
      key,
      url: input.url,
      priority: input.priority ?? 0,
      stateVersion: input.stateVersion ?? 0,
    })
    void processQueue()
  }, [processQueue])

  const interruptAndPlay = useCallback((input: { url: string; dedupeKey?: string; priority?: number; stateVersion?: number }) => {
    const audio = getAudioElement()
    const key = input.dedupeKey ?? input.url

    if (recentlyQueuedKeysRef.current.includes(key)) {
      return
    }

    recentlyQueuedKeysRef.current.push(key)
    if (recentlyQueuedKeysRef.current.length > 100) {
      recentlyQueuedKeysRef.current.shift()
    }

    queueRef.current = [{
      key,
      url: input.url,
      priority: input.priority ?? 0,
      stateVersion: input.stateVersion ?? 0,
    }]
    currentItemRef.current = null
    setCurrentPriority(input.priority ?? 0)

    if (audio) {
      audio.pause()
      audio.currentTime = 0
      audio.removeAttribute('src')
      audio.load()
    }

    isProcessingRef.current = false
    setIsPlaying(false)
    void processQueue()
  }, [getAudioElement, processQueue])

  const cancelUpToStateVersion = useCallback((stateVersion: number) => {
    const audio = getAudioElement()
    queueRef.current = queueRef.current.filter((item) => item.stateVersion > stateVersion)

    if (!currentItemRef.current || currentItemRef.current.stateVersion > stateVersion) {
      return
    }

    currentItemRef.current = null
    setCurrentPriority(0)
    if (audio) {
      audio.pause()
      audio.currentTime = 0
      audio.removeAttribute('src')
      audio.load()
    }
    isProcessingRef.current = false
    setIsPlaying(false)
    void processQueue()
  }, [getAudioElement, processQueue])

  const setVolume = useCallback(
    (v: number) => {
      const clamped = Math.max(0, Math.min(1, v))
      setVolumeState(clamped)
      const audio = getAudioElement()
      if (audio) {
        audio.volume = clamped
      }
    },
    [getAudioElement],
  )

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev
      const audio = getAudioElement()
      if (audio) {
        audio.muted = next
      }
      return next
    })
  }, [getAudioElement])

  return { enqueueUrl, interruptAndPlay, cancelUpToStateVersion, isPlaying, currentPriority, volume, setVolume, isMuted, toggleMute }
}
