# Auction Room

A full-stack live auction app for card lots. Buyers can register, join auction rooms, place realtime bids, and hear generated auction narration. Sellers can create auction rooms, add card lots, start/end auctions, and review logs.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, React Router
- **Backend:** Node.js, Express 5, TypeScript
- **Database:** PostgreSQL with Kysely migrations
- **Realtime:** WebSockets via `ws`
- **Auth:** JWT access tokens plus HttpOnly refresh-token cookies
- **Docs:** Swagger UI at `/api-docs` or `/api/api-docs` depending on `API_BASE_PATH`
- **Optional AI/audio:** ElevenLabs, narrator/LLM configuration, generated audio storage

## Repository Structure

```text
backend/    Express API, WebSocket server, DB migrations, auction runtime
frontend/   Vite React app for buyers and sellers
```

## Features

- Account registration and login
- Buyer lobby with auction room discovery
- Protected live auction rooms
- Realtime bidding over WebSockets
- Participant list, current bid, countdown, bid rejection handling
- Shared browser audio unlock flow
- Seller dashboard and workflow:
  - Create Auction
  - Add Card Lot
  - Start Auction
  - End Auction
  - Auction Logs
- Seller/admin role-aware route protection
- Backend OpenAPI documentation
- Auction runtime services for bidding, countdown, narration, transcript, and audio events

## Prerequisites

- Node.js and npm
- PostgreSQL database
- Optional: ElevenLabs/API provider credentials for narrated audio

## Environment Setup

Create `backend/.env` with the required backend settings. The app currently expects these values at startup:

```env
PORT=3000
API_BASE_PATH=/api
FRONTEND_URL=http://localhost:5173
ALLOWED_ORIGINS=http://localhost:5173

DB_HOST=localhost
DB_PORT=5432
DB_NAME=auction_room
DB_USER=postgres
DB_PASSWORD=postgres

ACCESS_TOKEN_SECRET=replace-me
REFRESH_TOKEN_SECRET=replace-me

DEFAULT_AUCTION_DURATION=120
MIN_BID_INCREMENT=5
ANTI_SNIPE_SECONDS=15

# Optional narration/audio settings
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=
NARRATOR_PROVIDER=
NARRATOR_API_KEY=
NARRATOR_MODEL=gpt-5-mini
UPLOADTHING_SECRET=
```

> Keep real secrets out of git. The checked-in `.env` files should be treated as local-only development files.

## Install Dependencies

Install backend dependencies:

```bash
cd backend
npm install
```

Install frontend dependencies:

```bash
cd ../frontend
npm install
```

## Database Setup

Create the configured PostgreSQL database, then run migrations from the backend directory:

```bash
cd backend
npm run migrate
```

The migration set creates users, roles, seller applications, auction rooms, card lots, bids, transcripts, and auction runtime tables.

## Running Locally

Start the backend API and WebSocket server:

```bash
cd backend
npm run dev
```

Start the frontend in another terminal:

```bash
cd frontend
npm run dev
```

Default local URLs:

- Frontend: `http://localhost:5173`
- Backend health check: `http://localhost:3000/api/health` when `API_BASE_PATH=/api`
- API docs: `http://localhost:3000/api/api-docs` when `API_BASE_PATH=/api`
- WebSocket: `ws://localhost:5173/api/ws?token=<JWT>` through the Vite dev proxy/app host

If `API_BASE_PATH` is empty, backend routes are mounted at root, for example `/health`, `/auth/login`, `/rooms`, and `/ws`.

## Development Scripts

Backend scripts:

```bash
cd backend
npm run dev      # run TypeScript server with ts-node
npm run build    # compile TypeScript
npm start        # run compiled dist/index.js
npm run migrate  # run database migrations
npm test         # build and run node:test suites
```

Frontend scripts:

```bash
cd frontend
npm run dev      # start Vite dev server
npm run build    # typecheck and build production assets
npm run lint     # run ESLint
npm run preview  # preview production build
```

## API Overview

Primary backend route groups:

- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/refresh`
- `POST /auth/logout`
- `GET /auth/me`
- `GET|POST|PATCH /seller-applications/...`
- `GET|POST|PATCH|DELETE /rooms/...`
- `GET /health`
- `GET /api-docs`
- `WS /ws?token=<JWT>`

Prefix these with `API_BASE_PATH` when configured. For example, with `API_BASE_PATH=/api`, login is `POST /api/auth/login`.

## WebSocket Flow

The live auction room connects with a JWT access token:

```text
ws://<host>/<API_BASE_PATH>/ws?token=<JWT>
wss://<host>/<API_BASE_PATH>/ws?token=<JWT>
```

Typical client lifecycle:

1. Log in and receive `accessToken`.
2. Open the WebSocket using the token query parameter.
3. Send `{ "type": "join_room", "roomId": "<room-id>" }` after the socket opens.
4. Handle room state, bid updates, countdown ticks, auction start/end events, errors, and optional audio events.
5. Re-send `join_room` after reconnecting.

## Auth and Roles

- Login returns an `accessToken` and `user` object.
- The refresh token is stored as an HttpOnly cookie.
- Buyers are routed to the lobby.
- Sellers and seller-capable users are routed to `/seller/dashboard`.
- Seller routes are protected in the frontend and backed by server-side role checks on seller operations.

## Common Development Flow

1. Start PostgreSQL.
2. Run backend migrations.
3. Start `backend` with `npm run dev`.
4. Start `frontend` with `npm run dev`.
5. Register a buyer or seller account.
6. Use seller routes to create/manage rooms, then join rooms from the buyer lobby.

## Verification

Before submitting changes, run:

```bash
cd backend
npm test

cd ../frontend
npm run lint
npm run build
```

## Notes

- The frontend currently centralizes API paths in `frontend/src/lib/api.ts`.
- The backend route prefix is controlled by `API_BASE_PATH` in `backend/src/config.ts`.
- Generated/static audio is served from `/static/audio` under the configured API base path.
- Swagger is the best source for request/response details during backend development.
