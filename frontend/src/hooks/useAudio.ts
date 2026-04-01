import { useRef, useCallback, useState, useEffect } from 'react'

interface UseAudioReturn {
  /** Enqueue a raw binary chunk (MP3 or PCM) for sequential playback */
  enqueueChunk: (data: ArrayBuffer) => void
  isPlaying: boolean
  volume: number
  setVolume: (v: number) => void
  isMuted: boolean
  toggleMute: () => void
}

/**
 * Manages audio playback of streaming binary chunks from the auctioneer.
 * AudioContext is created lazily on the first chunk to respect browser
 * autoplay policy — it must be resumed inside a user-gesture handler OR
 * after a user interaction has already unlocked the audio context.
 */
export function useAudio(): UseAudioReturn {
  const audioCtxRef = useRef<AudioContext | null>(null)
  const gainNodeRef = useRef<GainNode | null>(null)
  const queueRef = useRef<ArrayBuffer[]>([])
  const isProcessingRef = useRef(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [volume, setVolumeState] = useState(1)
  const [isMuted, setIsMuted] = useState(false)

  // Clean up on unmount
  useEffect(() => {
    return () => {
      audioCtxRef.current?.close().catch(() => undefined)
    }
  }, [])

  const ensureContext = useCallback((): AudioContext => {
    if (!audioCtxRef.current) {
      const ctx = new AudioContext()
      const gain = ctx.createGain()
      gain.connect(ctx.destination)
      gain.gain.value = volume
      audioCtxRef.current = ctx
      gainNodeRef.current = gain
    }
    return audioCtxRef.current
  }, [volume])

  const processQueue = useCallback(async () => {
    if (isProcessingRef.current || queueRef.current.length === 0) return

    isProcessingRef.current = true
    setIsPlaying(true)

    const ctx = ensureContext()

    // Resume suspended context (browser may suspend it)
    if (ctx.state === 'suspended') {
      await ctx.resume()
    }

    while (queueRef.current.length > 0) {
      const chunk = queueRef.current.shift()
      if (!chunk) break

      try {
        const buffer = await ctx.decodeAudioData(chunk.slice(0))
        const source = ctx.createBufferSource()
        source.buffer = buffer
        source.connect(gainNodeRef.current ?? ctx.destination)

        await new Promise<void>((resolve) => {
          source.onended = () => resolve()
          source.start(0)
        })
      } catch {
        // Decoding can fail for partial/corrupt chunks — skip and continue
        console.warn('[Audio] Failed to decode chunk, skipping.')
      }
    }

    isProcessingRef.current = false
    setIsPlaying(false)
  }, [ensureContext])

  const enqueueChunk = useCallback(
    (data: ArrayBuffer) => {
      queueRef.current.push(data)
      void processQueue()
    },
    [processQueue],
  )

  const setVolume = useCallback(
    (v: number) => {
      const clamped = Math.max(0, Math.min(1, v))
      setVolumeState(clamped)
      if (gainNodeRef.current) {
        gainNodeRef.current.gain.value = isMuted ? 0 : clamped
      }
    },
    [isMuted],
  )

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev
      if (gainNodeRef.current) {
        gainNodeRef.current.gain.value = next ? 0 : volume
      }
      return next
    })
  }, [volume])

  return { enqueueChunk, isPlaying, volume, setVolume, isMuted, toggleMute }
}
