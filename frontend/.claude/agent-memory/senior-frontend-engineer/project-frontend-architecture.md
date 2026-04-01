---
name: Frontend architecture — Live Auction Bidding Room
description: Stack, conventions, API shapes, and key decisions for the hackathon frontend at /Users/eleazar/hackathon-2026/frontend
type: project
---

## Stack

- Vite 8 + React 19 + TypeScript 5.9 (strict mode, bundler module resolution)
- react-router-dom for routing (BrowserRouter)
- Plain CSS modules co-located per component (no Tailwind, no CSS-in-JS)
- No state management library — useReducer in useAuction hook

## File structure

```
src/
  types.ts              — All shared types (mirrored from backend, no Node types)
  index.css             — Global CSS + design tokens (dark theme CSS vars)
  App.tsx               — BrowserRouter + AuthProvider + Routes
  context/AuthContext   — JWT in React state only (never localStorage)
  hooks/useWebSocket    — WS connect/reconnect/ping, exposes send() + connectionStatus
  hooks/useAuction      — useReducer for all auction state from WS messages
  hooks/useAudio        — Web Audio API for binary audio chunk playback
  pages/Login           — Login + register form (single page, mode toggle)
  pages/Lobby           — Room list + join/create room (polls every 10s)
  pages/AuctionRoom     — Main auction view with 3-column grid
  components/BidPanel   — Bid input, quick increments, bid history feed
  components/Countdown  — Timer with urgency animation (red < 10s)
  components/ItemCard   — Auction item display
  components/Participants — Participant list with last bids
```

## Auth

- POST /api/auth/login → { accessToken, user } (refresh token set as httpOnly cookie)
- POST /api/auth/register → { message } (fields: name, email, role, password)
- WS connects at /ws?token=<accessToken>
- JWT stored in AuthContext React state only

## REST API (all auth'd via Bearer token)

- GET /api/rooms?status= — list rooms
- POST /api/rooms — create room (auctioneer/admin only)
- POST /api/rooms/:roomId/participants — join room (body: { screen_name })
- GET /api/rooms/:roomId/bids — bid history

## WS protocol

Client sends: join_room, leave_room, place_bid, ping
Server sends: room_state, participant_joined, participant_left, new_bid, bid_rejected,
              countdown_tick, auction_start, auction_end, pong, error
Binary frames = audio chunks (MP3/PCM) from ElevenLabs auctioneer voice

## Design tokens

Dark theme CSS variables defined in index.css:
- --surface-1/2/3, --text-primary/secondary/muted, --border
- --accent, --accent-hover, --accent-text, --accent-bg, --accent-glow
- --danger, --danger-bg, --danger-glow
- --success, --success-bg, --warning, --warning-bg, --shadow

## Vite proxy

/api → http://localhost:3000
/ws → ws://localhost:3000
Configurable via VITE_BACKEND_URL env var

## Why:
Hackathon project (deadline 2026-03-29). Backend runs at :3000.
Auth uses access token (15m) + refresh token (httpOnly cookie, 7d).
WS identifies user by token query param.

## How to apply:
Reference these paths and shapes before adding any new feature.
Always proxy through Vite — never hardcode localhost:3000 in frontend code.
