import { useEffect, useRef, useCallback, useState } from 'react'
import type { ClientMessage, ServerMessage, ConnectionStatus } from '../types'

const PING_INTERVAL_MS = 30_000
const MAX_BACKOFF_MS = 30_000
const BASE_BACKOFF_MS = 1_000

interface UseWebSocketOptions {
  /** JWT access token — WS won't connect if null */
  token: string | null
  onMessage: (message: ServerMessage) => void
  onBinaryMessage?: (data: ArrayBuffer) => void
}

interface UseWebSocketReturn {
  send: (message: ClientMessage) => void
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
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const isMountedRef = useRef(true)

  // Keep stable refs for callbacks so the effect doesn't re-run on every render
  const onMessageRef = useRef(onMessage)
  onMessageRef.current = onMessage
  const onBinaryMessageRef = useRef(onBinaryMessage)
  onBinaryMessageRef.current = onBinaryMessage

  const clearTimers = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current)
      reconnectTimerRef.current = null
    }
    if (pingTimerRef.current) {
      clearInterval(pingTimerRef.current)
      pingTimerRef.current = null
    }
  }, [])

  const connect = useCallback(() => {
    if (!token || !isMountedRef.current) return

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const host = window.location.host
    const url = `${protocol}//${host}/ws?token=${encodeURIComponent(token)}`

    setConnectionStatus(
      reconnectAttemptRef.current === 0 ? 'connecting' : 'reconnecting',
    )

    const ws = new WebSocket(url)
    ws.binaryType = 'arraybuffer'
    wsRef.current = ws

    ws.addEventListener('open', () => {
      if (!isMountedRef.current) return
      reconnectAttemptRef.current = 0
      setConnectionStatus('connected')

      // Heartbeat
      pingTimerRef.current = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }))
        }
      }, PING_INTERVAL_MS)
    })

    ws.addEventListener('message', (event: MessageEvent) => {
      if (!isMountedRef.current) return

      if (event.data instanceof ArrayBuffer) {
        onBinaryMessageRef.current?.(event.data)
        return
      }

      if (typeof event.data === 'string') {
        try {
          const parsed = JSON.parse(event.data) as ServerMessage
          onMessageRef.current(parsed)
        } catch {
          console.error('[WS] Failed to parse message:', event.data)
        }
      }
    })

    ws.addEventListener('close', () => {
      if (!isMountedRef.current) return
      clearTimers()
      setConnectionStatus('reconnecting')
      scheduleReconnect()
    })

    ws.addEventListener('error', () => {
      // 'close' fires immediately after 'error', so we let that handle reconnect
    })
  }, [token, clearTimers])

  const scheduleReconnect = useCallback(() => {
    if (!isMountedRef.current || !token) return

    const attempt = reconnectAttemptRef.current
    const backoff = Math.min(BASE_BACKOFF_MS * Math.pow(2, attempt), MAX_BACKOFF_MS)
    reconnectAttemptRef.current += 1

    reconnectTimerRef.current = setTimeout(() => {
      if (isMountedRef.current && token) {
        connect()
      }
    }, backoff)
  }, [token, connect])

  // Main effect: connect when token is available, disconnect on cleanup
  useEffect(() => {
    isMountedRef.current = true

    if (token) {
      reconnectAttemptRef.current = 0
      connect()
    } else {
      setConnectionStatus('disconnected')
    }

    return () => {
      isMountedRef.current = false
      clearTimers()
      if (wsRef.current) {
        // Prevent the close handler from scheduling another reconnect
        wsRef.current.onclose = null
        wsRef.current.close()
        wsRef.current = null
      }
    }
  }, [token, connect, clearTimers])

  const send = useCallback((message: ClientMessage) => {
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message))
    } else {
      console.warn('[WS] Cannot send — socket is not open:', message.type)
    }
  }, [])

  return { send, connectionStatus }
}
