import { useEffect, useRef, useCallback, useState, useEffectEvent } from 'react'
import type { ClientMessage, ServerMessage, ConnectionStatus } from '../types'

const PING_INTERVAL_MS = 30_000
const MAX_BACKOFF_MS = 30_000
const BASE_BACKOFF_MS = 1_000
const WS_PATH_PREFIX = '/api'

interface UseWebSocketOptions {
  /** JWT access token — WS won't connect if null */
  token: string | null
  onMessage: (message: ServerMessage) => void
  onBinaryMessage?: (data: ArrayBuffer) => void
}

interface UseWebSocketReturn {
  send: (message: ClientMessage) => void
  sendIfOpen: (message: ClientMessage) => boolean
  connectionStatus: ConnectionStatus
}

export function useWebSocket({
  token,
  onMessage,
  onBinaryMessage,
}: UseWebSocketOptions): UseWebSocketReturn {
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('disconnected')
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectAttemptRef = useRef(0)
  const connectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const isMountedRef = useRef(true)
  const intentionallyClosingRef = useRef(false)

  const clearTimers = useCallback(() => {
    if (connectTimerRef.current) {
      clearTimeout(connectTimerRef.current)
      connectTimerRef.current = null
    }
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current)
      reconnectTimerRef.current = null
    }
    if (pingTimerRef.current) {
      clearInterval(pingTimerRef.current)
      pingTimerRef.current = null
    }
  }, [])

  const handleServerMessage = useEffectEvent((message: ServerMessage) => {
    onMessage(message)
  })

  const handleBinaryMessage = useEffectEvent((data: ArrayBuffer) => {
    onBinaryMessage?.(data)
  })

  const handleSocketMessage = useEffectEvent(async (event: MessageEvent) => {
    if (!isMountedRef.current) return

    if (typeof event.data === 'string') {
      try {
        const parsed = JSON.parse(event.data) as ServerMessage
        handleServerMessage(parsed)
      } catch {
        console.error('[WS] Failed to parse message:', event.data)
      }
      return
    }

    if (event.data instanceof ArrayBuffer) {
      handleBinaryMessage(event.data)
      return
    }

    if (event.data instanceof Blob) {
      try {
        const buffer = await event.data.arrayBuffer()
        if (isMountedRef.current) {
          handleBinaryMessage(buffer)
        }
      } catch {
        console.error('[WS] Failed to read binary frame.')
      }
    }
  })

  // Main effect: connect when token is available, disconnect on cleanup
  useEffect(() => {
    isMountedRef.current = true
    intentionallyClosingRef.current = false

    const connect = () => {
      if (!token || !isMountedRef.current) return

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const host = window.location.host
      const url = `${protocol}//${host}${WS_PATH_PREFIX}/ws?token=${encodeURIComponent(token)}`

      setConnectionStatus(
        reconnectAttemptRef.current === 0 ? 'connecting' : 'reconnecting',
      )

      const ws = new WebSocket(url)
      ws.binaryType = 'arraybuffer'
      wsRef.current = ws

      const handleOpen = () => {
        if (!isMountedRef.current) return
        reconnectAttemptRef.current = 0
        setConnectionStatus('connected')

        // Heartbeat
        pingTimerRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }))
          }
        }, PING_INTERVAL_MS)
      }

      const handleClose = () => {
        if (!isMountedRef.current || intentionallyClosingRef.current) return
        clearTimers()
        setConnectionStatus('reconnecting')

        if (!token) return

        const attempt = reconnectAttemptRef.current
        const backoff = Math.min(BASE_BACKOFF_MS * Math.pow(2, attempt), MAX_BACKOFF_MS)
        reconnectAttemptRef.current += 1

        reconnectTimerRef.current = setTimeout(() => {
          if (isMountedRef.current && token) {
            connect()
          }
        }, backoff)
      }

      const handleError = () => {
        // 'close' fires immediately after 'error', so we let that handle reconnect
      }

      ws.addEventListener('open', handleOpen)
      ws.addEventListener('message', handleSocketMessage)
      ws.addEventListener('close', handleClose)
      ws.addEventListener('error', handleError)
    }

    if (token) {
      reconnectAttemptRef.current = 0
      connectTimerRef.current = setTimeout(() => {
        connectTimerRef.current = null
        connect()
      }, 0)
    }

    return () => {
      isMountedRef.current = false
      intentionallyClosingRef.current = true
      clearTimers()
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }
    }
  }, [token, clearTimers])

  const send = useCallback((message: ClientMessage) => {
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message))
    } else {
      console.warn('[WS] Cannot send — socket is not open:', message.type)
    }
  }, [])

  const sendIfOpen = useCallback((message: ClientMessage) => {
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message))
      return true
    }

    return false
  }, [])

  return {
    send,
    sendIfOpen,
    connectionStatus: token ? connectionStatus : 'disconnected',
  }
}
