# Frontend WebSocket Guide

This backend exposes the realtime auction transport at:

```text
ws://<backend-host>/ws?token=<JWT>
wss://<backend-host>/ws?token=<JWT>
```

## Connection rules

- The JWT must be passed in the `token` query parameter.
- The backend authenticates that token during the WebSocket upgrade.
- If the token is invalid or expired, the upgrade is rejected with `401` or the socket is closed immediately.
- Reconnect is handled on the client. After reconnect, send `join_room` again to receive a fresh `room_state`.
- JSON messages carry both live room state and audio clip URLs over the same WebSocket connection.

## Client -> Server messages

Send these JSON message shapes only:

```ts
type ClientMessage =
  | { type: 'join_room'; roomId: string }
  | { type: 'leave_room'; roomId: string }
  | { type: 'place_bid'; roomId: string; amount: number }
  | { type: 'ping' }
```

Examples:

```json
{ "type": "join_room", "roomId": "room-123" }
```

```json
{ "type": "place_bid", "roomId": "room-123", "amount": 125 }
```

```json
{ "type": "ping" }
```

## Server -> Client messages

The frontend reducer should handle these exact shapes:

```ts
type AuctionItem = {
  name: string
  description: string
  imageUrl?: string
}

type ServerMessage =
  | {
      type: 'room_state'
      participants: Array<{ userId: string; username: string }>
      currentBid: number
      highestBidder: { userId: string; username: string } | null
      timeRemaining: number
      item: AuctionItem | null
      status: 'waiting' | 'active' | 'ended'
    }
  | { type: 'participant_joined'; userId: string; username: string }
  | { type: 'participant_left'; userId: string; username: string }
  | { type: 'new_bid'; userId: string; username: string; amount: number; timeRemaining: number }
  | { type: 'bid_rejected'; reason: string }
  | { type: 'countdown_tick'; timeRemaining: number }
  | { type: 'auction_start'; item: AuctionItem; startingPrice: number; duration: number }
  | { type: 'auction_end'; winner: { userId: string; username: string } | null; winningBid: number; item: AuctionItem }
  | { type: 'pong' }
  | { type: 'error'; message: string }
```

## Expected lifecycle

1. Open the socket with `?token=...`
2. On `open`, send:

```json
{ "type": "join_room", "roomId": "<roomId>" }
```

3. Expect an immediate `room_state`
4. During the session, handle:
- `participant_joined`
- `participant_left`
- `new_bid`
- `countdown_tick`
- `auction_start`
- `auction_end`
- `bid_rejected`
- `error`
- `pong`

## Important behavior

- `place_bid.amount` is in dollars, not cents.
- `currentBid`, `startingPrice`, and `winningBid` are also in dollars.
- `timeRemaining` and `duration` are in whole seconds.
- `bid_rejected` is sent only to the bidder.
- Audio, when available, is announced as JSON with a `room_audio` message and an `audioUrl`.

## Minimal client example

```ts
const ws = new WebSocket(`${wsBase}/ws?token=${token}`)

ws.onopen = () => {
  ws.send(JSON.stringify({ type: 'join_room', roomId }))
}

ws.onmessage = async (event) => {
  if (typeof event.data !== 'string') {
    const audioChunk = await event.data.arrayBuffer()
    handleAudioChunk(audioChunk)
    return
  }

  const message = JSON.parse(event.data)
  handleAuctionMessage(message)
}
```

## Error handling

- If the socket closes, reconnect on the client.
- After reconnect, send `join_room` again.
- Treat `error.message` as displayable or debug-visible depending on UX.
- If a bid fails, rely on `bid_rejected.reason`.

## Current backend assumption

The backend currently derives `item` from the room's first lot, and falls back to the room title/description if no lot exists. If the backend later gains explicit current-lot tracking, that payload will become more precise without changing the `/ws` transport path or message type names.
