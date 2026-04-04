## Goal

Turn the current real-time auction backend into an implementation that:

- persists auction state correctly in Postgres
- confirms bids immediately over WebSocket
- generates async AI auctioneer narration
- converts narration to audio with ElevenLabs
- exposes transcript history for replay
- stays functional when LLM or TTS systems fail

This plan is written against the current codebase, not a greenfield system.


## Current Baseline

The repo already has these pieces:

- DB tables for `rooms`, `participants`, and `bids`
- a `src/auction-rooms/service.ts` service for join, bid, and close flows
- in-memory room state in `src/ws/rooms.ts`
- WebSocket handling in `src/ws/handler.ts` and `src/ws/auction.ts`
- static string narration in `src/services/narration.ts`
- direct ElevenLabs streaming in `src/services/elevenlabs.ts`

Important gaps in the current implementation:

- in-memory room state is the source of truth during bidding, which can drift from DB state
- bid validation is split between memory and DB instead of being centralized in one transactional service
- money is stored in `bids.amount` as `decimal(12,2)` strings, while the target design wants integer cents
- narration is coupled directly to auction flow instead of being event-driven
- there is no transcript persistence
- there is no durable lifecycle manager for restart recovery or close scheduling
- current WebSocket messages do not include transcript catch-up or narration sequencing


## Core Design Decisions

These decisions should be treated as implementation constraints.

### 1. Keep existing `rooms` terminology

Do not introduce a parallel `auctions` table unless there is a clear product need to support multiple auctions per room. The current backend already models the live auction as a room. Extend that model instead of duplicating it.

Recommended mapping:

- `rooms` = live auctions
- `participants` = joined bidders
- `bids` = submitted bids
- new `auction_transcript_entries` = narration history

If richer item metadata is needed later, add room/item fields or a separate `auction_items` table in a follow-up. Do not block the AI narration implementation on that.

### 2. Make the database the source of truth for bids

The canonical current price, leading bidder, bid count, end time, and status should come from the DB-backed auction service. In-memory state should only support:

- active WebSocket subscriptions
- rate limiting caches
- debounce windows
- per-room timers
- per-room narration/audio queues

### 3. Keep bidding synchronous; make narration/TTS asynchronous

Bid acceptance must complete without waiting on:

- LLM generation
- TTS generation
- audio upload
- WebSocket delivery to unrelated clients

The user who places a valid bid should receive a bid confirmation immediately after the DB transaction succeeds.

### 4. Implement audio delivery in the simplest reliable way first

The current code streams binary audio directly from ElevenLabs to clients. For production reliability, implement buffered clip delivery first:

- generate narration text
- create audio clip
- store the clip or otherwise obtain a durable URL
- broadcast `audioUrl` with the transcript entry

Direct binary streaming can be revisited later as an optimization.


## Target Architecture

### Services to add or refactor

- `src/services/auctionEventBus.ts`
  - typed in-process pub/sub
  - subscriber failures must not break other subscribers

- `src/services/biddingService.ts`
  - owns transactional bid placement and close logic
  - emits domain events only after successful state transitions

- `src/services/narratorService.ts`
  - subscribes to auction events
  - debounces rapid bid bursts
  - creates transcript entries
  - emits `narration:ready`

- `src/services/ttsService.ts`
  - subscribes to `narration:ready`
  - generates audio in transcript sequence order per room
  - updates transcript entries with `audio_url`

- `src/services/auctionLifecycleManager.ts`
  - manages room timers
  - restores timers on server startup
  - emits `going_once`, `going_twice`, and close events

### Existing modules to update

- `src/auction-rooms/service.ts`
  - either shrink into room CRUD/lookup helpers or fold its bid logic into `biddingService.ts`

- `src/ws/handler.ts`
  - keep auth and socket plumbing
  - route bid placement through `biddingService.ts`
  - support subscription/catch-up behavior for transcript entries

- `src/ws/auction.ts`
  - likely split or rename; it currently mixes validation, state mutation, timer control, broadcast logic, narration, and persistence

- `src/services/narration.ts`
  - keep only fallback/static narration helpers if useful

- `src/services/elevenlabs.ts`
  - refactor away from direct room streaming toward text-to-audio clip generation


## Data Model Changes

### Extend `rooms`

The current `rooms` table is missing fields required for durable auction lifecycle behavior. Add:

- `title`
- `description`
- `starting_price_cents`
- `current_price_cents`
- `reserve_price_cents` nullable
- `bid_count`
- `end_time`
- `updated_at`

Consider also:

- `last_bid_at`
- `winner_user_id` or keep winner derivation via `winner_participant_id`

Status can remain room-based, but define the lifecycle explicitly:

- `waiting`
- `active`
- `closed`
- optionally `cancelled`

### Update `bids`

Move to integer cents rather than decimal strings.

Recommended changes:

- add `amount_cents integer not null`
- add `status varchar(20) not null default 'valid'`
- keep `source`
- keep `created_at`

Then migrate reads/writes to `amount_cents` before removing legacy `amount`.

Recommended statuses:

- `valid`
- `outbid`
- `rejected`

Do not attempt to represent every failed bid attempt as a DB row in phase 1. It is acceptable for rejected bids to be returned to the client without persistence unless product requirements explicitly need an audit log.

### Add `auction_transcript_entries`

Create an append-only table:

```ts
id uuid primary key
room_id uuid not null references rooms(id) on delete cascade
entry_type varchar(32) not null
content text not null
audio_url text null
sequence_number integer not null
metadata jsonb not null default '{}'::jsonb
created_at timestamptz not null default now()
```

Indexes:

- `(room_id, sequence_number asc)` unique
- `(room_id, created_at asc)`

Notes:

- Use `room_id`, not `auction_id`, to match the existing schema
- Transcript rows are append-only
- `audio_url` is the only field that may be updated after insert if clip generation is asynchronous


## Event Model

Create a typed event bus with these minimum events:

```ts
type AuctionEvent =
  | { type: 'auction:started'; roomId: string; title: string; description: string; startingPriceCents: number }
  | { type: 'bid:placed'; roomId: string; userId: string; displayName: string; amountCents: number; previousPriceCents: number; bidCount: number; endTime: Date }
  | { type: 'bid:rejected'; roomId: string; userId: string; reason: string }
  | { type: 'auction:extended'; roomId: string; newEndTime: Date; reason: string }
  | { type: 'auction:going_once'; roomId: string; currentPriceCents: number; leadingBidder: string | null }
  | { type: 'auction:going_twice'; roomId: string; currentPriceCents: number; leadingBidder: string | null }
  | { type: 'auction:milestone'; roomId: string; milestone: string; currentPriceCents: number }
  | { type: 'auction:closed'; roomId: string; winnerUserId: string | null; winnerDisplayName: string | null; finalPriceCents: number }
  | { type: 'narration:ready'; roomId: string; transcriptEntryId: string; sequenceNumber: number; entryType: string; text: string }
  | { type: 'narration:audio_ready'; roomId: string; transcriptEntryId: string; sequenceNumber: number; entryType: string; text: string; audioUrl: string | null }
```

Rules:

- subscribers must never throw into the emitter
- event payloads should use cents consistently
- WebSocket broadcasting and narration should subscribe independently


## Bidding Service Requirements

`src/services/biddingService.ts` should be the only place that decides whether a bid is accepted.

### Responsibilities

- lock the room row during bid placement
- validate room status and end time
- validate participant membership
- validate min increment
- validate “already highest bidder” if that rule is desired
- insert the new bid
- mark the previous highest bid as `outbid`
- update room `current_price_cents`, `bid_count`, and `end_time` when anti-sniping applies
- return a discriminated union result
- emit domain events after the transaction succeeds

### Required result type

```ts
type BidResult =
  | {
      success: true
      bid: {
        id: string
        roomId: string
        userId: string
        displayName: string
        amountCents: number
        createdAt: Date
      }
      room: {
        id: string
        currentPriceCents: number
        bidCount: number
        endTime: Date
        status: 'active' | 'closed'
      }
    }
  | {
      success: false
      reason:
        | 'room_not_found'
        | 'auction_not_active'
        | 'auction_expired'
        | 'not_a_participant'
        | 'bid_too_low'
        | 'already_highest'
        | 'rate_limited'
    }
```

### Concurrency approach

Use both:

- DB transaction with row-level lock as the correctness mechanism
- per-room in-memory mutex as a contention reducer

The DB lock is mandatory. The in-memory mutex is an optimization.

### Rate limiting

Keep the current in-memory per-user per-room throttle, but move it into the bidding service or a helper it owns. Do not leave rate limiting split across WebSocket handlers and service code.


## Narrator Service Requirements

### Purpose

Generate auctioneer-style transcript entries from auction events without blocking bidding.

### Responsibilities

- maintain a small per-room narration context in memory
- debounce rapid bid events for approximately 2 seconds
- build prompts from current room state and recent transcript entries
- call the LLM
- insert transcript entries in sequence order
- emit `narration:ready`
- fall back to deterministic text if LLM generation fails

### Important implementation constraint

The current project does not include an LLM SDK dependency. Phase 1 should define a provider abstraction rather than baking Anthropic directly into business logic.

Recommended shape:

- `src/services/llmNarratorClient.ts`
  - `generateNarration(input): Promise<string>`
- `src/services/narratorService.ts`
  - provider-agnostic orchestration and fallback behavior

If Anthropic is chosen, add the dependency and isolate it behind the client module.

### Prompt constraints

Keep outputs:

- short: 1 to 3 sentences
- spoken-text only
- varied in phrasing
- safe to replay in transcript history

### Sequence numbers

Sequence numbers must be assigned by the backend, not inferred by clients.

Recommended approach:

- inside the transcript insert transaction, compute `max(sequence_number) + 1` for the room under lock, or
- maintain a `next_transcript_sequence` counter on `rooms`

The counter-on-room approach is cleaner if transcript throughput will be high.


## TTS Service Requirements

### Purpose

Convert transcript text into playable audio clips without breaking auction flow.

### Responsibilities

- subscribe to `narration:ready`
- generate audio in transcript sequence order per room
- upload or otherwise persist the clip
- update `audio_url`
- emit `narration:audio_ready`

### Refactor guidance

The current `src/services/elevenlabs.ts` pushes audio chunks directly to sockets. That is the wrong abstraction for transcript-driven playback. Refactor it into a provider utility that does one thing:

- input: text
- output: `Buffer` or readable stream

The room broadcasting logic should move out of that file.

### Storage dependency

This plan assumes a place to store generated audio. The repo does not currently contain S3/GCS storage code, so phase 1 must either:

- add object storage integration, or
- temporarily store clips locally for development with a predictable static file URL path

Choose one explicitly before implementation starts.


## WebSocket Changes

Keep the existing `/ws` transport and JWT upgrade flow, but update the message model.

### Client to server

- `auction:subscribe` with `roomId`
- `auction:unsubscribe` with `roomId`
- `bid:place` with `roomId` and `amountCents`

You can keep backwards-compatible aliases for current message names during transition, but the service layer should use the new naming consistently.

### Server to client

- `auction:state`
- `bid:accepted`
- `bid:rejected`
- `auction:update`
- `auction:narration`
- `auction:closed`

### Join/catch-up behavior

On subscribe:

- join the room socket registry
- send current room state from the DB-backed service
- send the last N transcript entries

Do not rely solely on in-memory room state when a client joins after restart.


## Lifecycle Manager Requirements

`src/services/auctionLifecycleManager.ts` should own timers and restart recovery.

### Responsibilities

- on boot, load all active rooms with `end_time`
- schedule close timers
- schedule `going_once` and `going_twice` warnings
- on accepted bid, reschedule those timers
- on room close, clean up timers and narration/audio context

### Cadence

Recommended defaults:

- anti-snipe window: 30 seconds
- extension: 30 seconds
- `going_once`: 30 seconds remaining
- `going_twice`: 15 seconds remaining

These must live in config, not as literals in auction code.


## REST API Changes

Add transcript endpoints:

- `GET /api/rooms/:id/transcript`
- `GET /api/rooms/:id/transcript/full-text`

Keep route naming aligned with the existing resource model. Do not introduce `/api/auctions/...` while the rest of the backend still exposes rooms.

Optional follow-up:

- `GET /api/rooms/:id/transcript/summary`

That summary endpoint should be deferred until the core transcript flow is stable.


## Configuration

Extend config with an `auctionRuntime` section or similar for:

- `minBidIncrementCents`
- `antiSnipeWindowSeconds`
- `antiSnipeExtensionSeconds`
- `goingOnceAtSeconds`
- `goingTwiceAtSeconds`
- `narratorDebounceMs`
- `narratorMaxContextBids`
- `narratorMaxRecentTranscript`
- `bidRateLimitPerSecond`
- `ttsVoiceId`
- `ttsModel`
- `transcriptAudioBaseUrl`

Keep existing config names working until callers are migrated. Avoid large config renames and code rewrites in the same commit unless necessary.


## Phased Implementation Plan

### Phase 1: Stabilize the domain model

Deliverables:

- add room lifecycle fields and transcript table migration
- add integer-cent bid column migration
- update Kysely DB types
- add helper formatters for cents

Acceptance criteria:

- migrations run cleanly on a fresh DB
- existing room flows still build
- no code path writes new bids using decimal strings

### Phase 2: Centralize bid acceptance

Deliverables:

- create `biddingService.ts`
- move bid validation and persistence there
- make DB transaction the canonical acceptance path
- emit `bid:placed`, `bid:rejected`, and `auction:extended`

Acceptance criteria:

- concurrent bids cannot produce an invalid winner
- rejected bids are returned as typed failures, not uncaught exceptions
- WebSocket handler no longer contains auction business logic

### Phase 3: Add lifecycle management

Deliverables:

- create `auctionLifecycleManager.ts`
- restore timers on boot
- reschedule on anti-sniping extension
- emit `going_once`, `going_twice`, and `auction:closed`

Acceptance criteria:

- active rooms survive process restart without losing close timing
- a last-second valid bid extends the room end time and reschedules warnings

### Phase 4: Add transcript generation

Deliverables:

- create event bus
- create narrator service and LLM provider abstraction
- insert transcript entries with sequence numbers
- emit `narration:ready`

Acceptance criteria:

- bid acceptance is not delayed by narration generation
- rapid bid bursts produce a coherent transcript entry
- LLM failures still produce fallback transcript text

### Phase 5: Add TTS pipeline

Deliverables:

- refactor ElevenLabs integration into clip generation
- implement per-room audio sequencing
- persist `audio_url`
- emit `narration:audio_ready`

Acceptance criteria:

- transcript entries can exist without audio
- audio is delivered in transcript order
- a failed TTS request does not break later entries

### Phase 6: Update WebSocket contract

Deliverables:

- add subscribe/catch-up flow
- broadcast state updates from the service/event model
- broadcast transcript text and `audioUrl`

Acceptance criteria:

- a new subscriber receives current state plus recent transcript history
- bid confirmation arrives before narration
- closed rooms broadcast final state consistently

### Phase 7: Add transcript REST endpoints

Deliverables:

- transcript routes, schemas, and OpenAPI docs

Acceptance criteria:

- transcript replay works without WebSocket connection
- full-text endpoint returns deterministic concatenated narration


## Testing Requirements

This plan is not implementation-ready without tests. Minimum required coverage:

### Unit tests

- bid validation rules
- anti-sniping extension logic
- lifecycle warning scheduling
- narration debounce behavior
- transcript sequence assignment

### Integration tests

- concurrent bid placement against the DB transaction path
- room close with winner persistence
- transcript entry creation after `bid:placed`
- fallback behavior when LLM provider fails
- fallback behavior when ElevenLabs provider fails

### Manual verification

- join room over WebSocket
- place valid and invalid bids
- observe state updates
- observe transcript text
- observe audio URL playback
- restart server during an active room and verify timers recover


## Operational Risks

### 1. Schema migration complexity

Changing bids from decimal strings to integer cents touches DB types, service code, WebSocket payloads, and formatting. Treat this as an explicit migration step, not an incidental refactor.

### 2. Restart recovery

Any timer-only lifecycle behavior without `end_time` persistence will fail after process restart. This must be solved before claiming the auction flow is durable.

### 3. Provider latency

LLM and TTS APIs will be slower and less reliable than local code. Timeouts, fallbacks, and per-room queue isolation are mandatory.

### 4. Sequence ordering

Transcript and audio ordering will become inconsistent unless sequence numbers are assigned centrally and delivery is queued per room.


## Explicit Non-Goals For First Pass

Do not block the first implementation on:

- multi-process distributed event buses
- direct binary audio streaming to clients
- post-auction AI summaries
- custom voice cloning workflows
- a full historical audit log of rejected bid attempts
- introducing a separate `auctions` aggregate if `rooms` already satisfies the product model


## Recommended File Plan

- `src/db/migrations/007_*.ts`
  - extend `rooms`
  - add transcript table
  - start bid cents migration

- `src/db/types.ts`
  - update room, bid, and transcript types

- `src/services/auctionEventBus.ts`
- `src/services/biddingService.ts`
- `src/services/auctionLifecycleManager.ts`
- `src/services/narratorService.ts`
- `src/services/llmNarratorClient.ts`
- `src/services/ttsService.ts`
- `src/services/elevenlabs.ts`
  - refactor to provider utility

- `src/ws/handler.ts`
- `src/ws/rooms.ts`
- `src/ws/auction.ts`
  - likely reduced or replaced

- `src/routes/auctionTranscript.ts` or `src/auction-rooms/transcript-routes.ts`


## Definition Of Done

This feature is complete when all of the following are true:

- valid bids are accepted through a DB-backed transactional service
- clients receive immediate bid confirmation over WebSocket
- room close timing survives process restarts
- narration is generated asynchronously and stored in `auction_transcript_entries`
- audio generation is asynchronous and optional
- transcript history can be replayed via REST and WebSocket catch-up
- LLM/TTS failures degrade gracefully without affecting bid acceptance
- the implementation uses existing `rooms` domain language consistently, or a deliberate full-domain rename is completed everywhere
