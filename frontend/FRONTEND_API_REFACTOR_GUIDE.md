# Frontend API Refactor Guide

## What changed

The backend is no longer mounted under `/api`.

Current backend route prefixes from [`src/app.ts`](/Users/eleazar/hackathon-2026/backend/src/app.ts):

- `POST /auth/...`
- `GET|POST|PATCH /seller-applications/...`
- `GET|POST|PATCH|DELETE /rooms/...`
- `GET /health`
- `GET /api-docs`
- `WS /ws`

That means frontend calls like `/api/rooms` must now become `/rooms`.

## Current frontend impact

Auth is already using the new root-level routes:

- [`src/pages/Login.tsx`](/Users/eleazar/hackathon-2026/frontend/src/pages/Login.tsx) uses `/auth/register`
- [`src/pages/Login.tsx`](/Users/eleazar/hackathon-2026/frontend/src/pages/Login.tsx) uses `/auth/login`

The remaining stale `/api` room calls are in [`src/pages/Lobby.tsx`](/Users/eleazar/hackathon-2026/frontend/src/pages/Lobby.tsx):

- `/api/rooms`
- `/api/rooms`
- `/api/rooms/:roomId/participants`

## Fastest migration

Replace these mappings:

- `/api/rooms` -> `/rooms`
- `/api/rooms/:roomId` -> `/rooms/:roomId`
- `/api/rooms/:roomId/participants` -> `/rooms/:roomId/participants`
- `/api/rooms/:roomId/bids` -> `/rooms/:roomId/bids`
- `/api/seller-applications` -> `/seller-applications`
- `/api/auth/*` -> `/auth/*`

For the current codebase, the immediate patch is:

```ts
// before
fetch('/api/rooms', ...)
fetch(`/api/rooms/${roomId}/participants`, ...)

// after
fetch('/rooms', ...)
fetch(`/rooms/${roomId}/participants`, ...)
```

## Safer refactor pattern

Do not leave raw route strings scattered across pages. Create a single API path helper and use it everywhere.

Suggested shape:

```ts
// src/lib/api.ts
const API_PREFIX = ''

export const apiPaths = {
  auth: {
    login: () => `${API_PREFIX}/auth/login`,
    register: () => `${API_PREFIX}/auth/register`,
    refresh: () => `${API_PREFIX}/auth/refresh`,
    me: () => `${API_PREFIX}/auth/me`,
    logout: () => `${API_PREFIX}/auth/logout`,
  },
  rooms: {
    list: () => `${API_PREFIX}/rooms`,
    detail: (roomId: string) => `${API_PREFIX}/rooms/${roomId}`,
    participants: (roomId: string) => `${API_PREFIX}/rooms/${roomId}/participants`,
    leave: (roomId: string) => `${API_PREFIX}/rooms/${roomId}/participants/me`,
    bids: (roomId: string) => `${API_PREFIX}/rooms/${roomId}/bids`,
    transcript: (roomId: string) => `${API_PREFIX}/rooms/${roomId}/transcript`,
    logs: (roomId: string) => `${API_PREFIX}/rooms/${roomId}/logs`,
  },
  sellerApplications: {
    list: () => `${API_PREFIX}/seller-applications`,
    mine: () => `${API_PREFIX}/seller-applications/me`,
    detail: (id: string) => `${API_PREFIX}/seller-applications/${id}`,
    approve: (id: string) => `${API_PREFIX}/seller-applications/${id}/approve`,
    reject: (id: string) => `${API_PREFIX}/seller-applications/${id}/reject`,
  },
}
```

Then update components to call `apiPaths.*` instead of hardcoded strings.

## Recommended HTTP wrapper

Because auth uses both bearer tokens and refresh cookies, centralize fetch behavior too.

```ts
// src/lib/api-client.ts
export async function apiFetch(path: string, init: RequestInit = {}) {
  return fetch(path, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    ...init,
  })
}
```

Why:

- `credentials: 'include'` is needed for refresh-token cookie flows
- shared headers stop per-page drift
- a single wrapper is the right place for future `401 -> refresh -> retry` logic

## Refactor checklist

1. Search the frontend for `/api`.
2. Replace every stale route with the new root-level route.
3. Move route construction into a shared `apiPaths` module.
4. Move fetch defaults into a shared `apiFetch` helper.
5. Verify all auth endpoints still send cookies when needed.
6. Verify room flows still send `Authorization: Bearer ...`.
7. Verify WebSocket still connects to `/ws` without any `/api` prefix changes.

## Validation pass

After refactoring, verify these flows:

1. Register: `POST /auth/register`
2. Login: `POST /auth/login`
3. Load lobby rooms: `GET /rooms`
4. Create room: `POST /rooms`
5. Join room: `POST /rooms/:roomId/participants`
6. Enter live room and connect WebSocket: `GET /ws?token=...`

## Notes specific to this repo

- [`src/hooks/useWebSocket.ts`](/Users/eleazar/hackathon-2026/frontend/src/hooks/useWebSocket.ts) already uses `/ws`, so it does not need the `/api` fix.
- [`src/context/AuthContext.tsx`](/Users/eleazar/hackathon-2026/frontend/src/context/AuthContext.tsx) keeps the access token only in memory, so refresh/session hydration logic should stay centralized once added.
- The backend route source of truth is [`src/app.ts`](/Users/eleazar/hackathon-2026/backend/src/app.ts), plus the route files under [`src/auth/routes.ts`](/Users/eleazar/hackathon-2026/backend/src/auth/routes.ts), [`src/seller-applications/routes.ts`](/Users/eleazar/hackathon-2026/backend/src/seller-applications/routes.ts), and [`src/auction-rooms/routes.ts`](/Users/eleazar/hackathon-2026/backend/src/auction-rooms/routes.ts).
