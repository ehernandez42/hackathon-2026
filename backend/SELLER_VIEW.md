# Seller View Frontend Agent Brief

## Implementation Status

Frontend implementation is now partially complete in this repo.

Completed frontend work:

- seller-capable role handling is wired into the frontend
- login now routes seller-capable users to `/seller/dashboard`
- seller-only route protection is implemented
- seller dashboard page is implemented
- seller workflow placeholder pages are implemented for:
  - `/seller/auctions/create`
  - `/seller/lots/add`
  - `/seller/auctions/start`
  - `/seller/auctions/end`
  - `/seller/logs`
- seller navigation is linked into the existing app
- plain CSS styling is in place for the seller workspace

Current frontend auth contract in use:

- login is currently parsed from a payload that may contain `accessToken` and `user`
- the frontend currently treats `user.role` as the effective role source once the payload is extracted
- the role parser is tolerant of shallow wrappers such as `data`, `session`, or `result`

Current seller-capable role behavior:

- the frontend treats `seller`, `auctioneer`, and `admin` as seller-capable roles
- this was done to preserve the existing `auctioneer` flow while allowing the backend to introduce a canonical `seller` role

Backend handoff required:

- confirm the canonical backend role name:
  - if seller users should truly be `seller`, return `seller` consistently
  - if seller users should remain `auctioneer`, decide whether the frontend should keep the compatibility alias or be simplified later
- confirm the final login/session/me payload shape so the temporary tolerant parsing can be reduced to the real contract
- implement real seller API flows for:
  - creating auctions
  - adding card lots
  - starting auctions
  - ending auctions
  - fetching auction logs
- make all frontend-consumed backend routes reachable from the browser under `/api/...`
  - the frontend is currently written against `/api/auth/*`, `/api/rooms/*`, and `/api/seller-applications/*`
  - in local development, the frontend proxy strips the `/api` prefix before forwarding
- enforce seller authorization on backend seller endpoints
  - frontend route guards are not sufficient
  - backend should independently reject non-seller access
  - the frontend currently treats `seller` and `admin` as seller-capable and expects backend enforcement to match the canonical contract
- return seller workflow data needed to replace the current placeholder pages
  - each seller response should include enough data to drive the next step in the workflow
  - at minimum, return stable identifiers and state such as `room.id`, `room.status`, lot status, relevant timestamps, and a predictable `error` or `message` field on failure
- confirm the canonical seller workflow transport
  - if seller actions should remain REST-driven, keep the seller workflow on HTTP and document the final request and response shapes
  - if some seller actions are supposed to happen over WebSocket, define that explicitly now
  - the current live-room socket remains `/ws`, but no seller-specific socket contract has been wired for these pages yet
- confirm the canonical seller API shape before more frontend wiring happens
  - the UI structure exists, but the actual forms and persistence flow should follow the backend contract rather than placeholder assumptions

Additional seller workflow requirements from current frontend integration:

- seller pages already exist for:
  - `/seller/auctions/create`
  - `/seller/lots/add`
  - `/seller/auctions/start`
  - `/seller/auctions/end`
  - `/seller/logs`
- backend support expected by those pages includes:
  - creating a room in a waiting state
  - associating lots or items with a room
  - activating a room for bidding
  - closing a room cleanly
  - exposing event or log data sufficient to review what happened after closeout

Implement a seller-only frontend flow in this Vite + React + TypeScript app.

The goal is not to build authentication from scratch. Authentication already exists. Your job is to extend the authenticated frontend experience so that users with the seller role are routed into a seller workspace and can access seller-only pages.

## Product Goal

After login, a seller should land in a Seller Dashboard that presents this workflow in order:

1. Create Auction
2. Add Card Lot
3. Start Auction
4. End Auction
5. Auction Logs

Non-seller behavior should remain unchanged.

## Work In The Existing Frontend

This repo already has the relevant integration points:

- `src/pages/Login.tsx` handles login and currently navigates to `/lobby`
- `src/context/AuthContext.tsx` stores the authenticated user and token
- `src/App.tsx` contains route protection and route registration
- `src/types.ts` defines `AuthUser` and the current role union

Use those files as the primary touchpoints instead of inventing a parallel auth flow.

## First Priority: Confirm The Real Auth Payload Shape

Do not assume where `role` lives in the backend response.

Before locking in any types or helpers, inspect the actual frontend login/session response and confirm the real payload shape returned by the API. The current login code in `src/pages/Login.tsx` expects:

```ts
{
  accessToken?: string
  user?: AuthUser
}
```

That may already be correct, or it may be incomplete if the backend changed. Verify the real response the frontend consumes before you add seller logic.

Acceptable ways to verify:

- inspect the existing frontend fetch usage
- inspect shared frontend types
- inspect backend API handlers if they are available in the workspace
- add temporary development logging if needed

Do not base the role path on database assumptions alone.

## Current Repo Constraint To Resolve Carefully

The frontend currently defines:

```ts
export type UserRole = 'user' | 'auctioneer' | 'admin'
```

This means seller support is not just a routing change. You need to decide, based on the real backend/API shape, whether:

- `seller` is a new distinct role that must be added to the frontend type system, or
- the existing `auctioneer` role is actually the seller-equivalent and the naming should stay aligned with the backend

Do not silently replace one with the other without checking the real API contract.

## Required Outcomes

Implement all of the following:

1. Extract the authenticated user role from the real API response safely.
2. Route seller users into a seller dashboard after login.
3. Add seller-only routes/pages for the full workflow.
4. Prevent non-seller users from accessing seller pages.
5. Style the seller dashboard with plain CSS and responsive layout behavior.

## Seller Experience Requirements

When the authenticated user is a seller:

- send them to a seller landing route after login
- show a visible `Seller Dashboard` heading
- render the seller workflow in this exact order:
  - Create Auction
  - Add Card Lot
  - Start Auction
  - End Auction
  - Auction Logs

Each workflow item should be clickable and route to its own page or placeholder page.

Suggested route shape:

- `/seller/dashboard`
- `/seller/auctions/create`
- `/seller/lots/add`
- `/seller/auctions/start`
- `/seller/auctions/end`
- `/seller/logs`

You can adapt route names if the app already has stronger conventions, but keep the flow and order intact.

## Non-Seller Behavior

Do not regress the current bidder/non-seller flow.

- existing non-seller users should still be able to log in and reach their current destination
- existing protected routes should keep working
- if a non-seller hits a seller route directly, redirect them to the normal authenticated landing page or show an explicit unauthorized state

## Recommended Implementation Shape

Keep the changes small and aligned with the current codebase.

Recommended responsibilities:

- `src/types.ts`
  - update role types only after confirming the backend contract
- `src/pages/Login.tsx`
  - branch post-login navigation based on the authenticated role
- `src/context/AuthContext.tsx`
  - keep seller role data accessible through the existing auth context
- `src/App.tsx`
  - register seller routes and seller-only guards
- `src/pages/`
  - add seller dashboard and seller workflow placeholder pages
- `src/components/`
  - optional shared seller card/tile component if it reduces duplication
- `src/pages/*.css` or `src/components/*.css`
  - plain CSS only

Do not add Tailwind or a new UI library.

## Guarding Rules

Use a dedicated seller guard or role-aware auth guard.

Expected behavior:

- unauthenticated user on seller route -> redirect to login
- authenticated non-seller on seller route -> redirect to normal app area or unauthorized view
- authenticated seller on seller route -> allow access

## UI Expectations

The seller dashboard should feel like a seller workspace, not a generic list of links.

Minimum expectations:

- horizontal workflow presentation on desktop
- clean vertical stacking on smaller screens
- obvious click targets
- plain CSS
- visually clear sequence/progression

You do not need to fully implement auction creation logic in this task. Placeholder pages are acceptable if the routes and structure are correct.

## Definition Of Done

The task is complete when all of the following are true:

- the real auth payload shape has been verified before role extraction logic is finalized
- seller role handling matches the real backend/API contract
- seller users land in seller routes after login
- seller dashboard exists and shows the required ordered workflow
- seller workflow routes exist
- seller-only route protection works
- non-seller flow still works
- styling is implemented with plain CSS

## Avoid These Mistakes

- do not guess the role path
- do not assume database schema equals API response shape
- do not hardcode `seller` if the backend still uses another role name
- do not break the existing `/lobby` flow for non-seller users
- do not introduce a second auth state source outside the existing auth context

## Execution Mindset

Treat this as an integration task, not a greenfield feature. Inspect the existing auth flow first, confirm the backend contract, then make the smallest coherent set of changes through the current routing, typing, and context layers.
