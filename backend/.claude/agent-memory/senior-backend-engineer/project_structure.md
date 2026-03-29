---
name: project_structure
description: Architecture, module layout, and key conventions for the hackathon-2026 backend
type: project
---

Express + Kysely + Postgres + TypeScript backend.

**Why:** Hackathon project building a JWT-authenticated API from scratch.
**How to apply:** Follow these conventions for all new code.

## Module layout

- `src/app.ts` — Express app factory (helmet, CORS, cookie-parser, routes, error handler)
- `src/index.ts` — Server entry point (listen, graceful shutdown, uncaught exception handling)
- `src/config.ts` — All env vars centralized here; `requireEnv()` throws on missing required vars
- `src/db/index.ts` — Kysely instance + `appDb = db.withSchema('hackathon')`
- `src/db/types.ts` — Kysely table interfaces + `Database` type
- `src/db/migrate.ts` — Migration runner script (`npm run migrate`)
- `src/db/migrations/` — Numbered migration files (`001_...`, `002_...`)
- `src/auth/` — All auth logic: routes, service, JWT, password, cookies, email, schemas, resetToken
- `src/middleware/` — authenticate (JWT bearer), validate (Zod), rateLimits

## Key conventions

- DB schema: `hackathon` — always use `appDb` (withSchema applied), not raw `db`
- Kysely migration table schema: `hackathon`
- `src/models/users.ts` is dead code (superseded by `src/db/types.ts`) — ignore it
- Config is loaded once in `src/config.ts` using dotenv; all other files import from config
- No `console.log` in production paths — only `console.error` in the global error handler
- Error classes (e.g. `InvalidCredentialsError`) live in the service layer and are caught in route handlers
- All route handlers are `async` and re-throw unexpected errors for the global handler

## Auth system (implemented)

- POST /auth/register, /auth/login, /auth/refresh, /auth/logout, GET /auth/me
- POST /auth/forgot-password, /auth/reset-password
- Access tokens: HS256, 15 min, Bearer header
- Refresh tokens: HS256, 7 days, httpOnly cookie (`refresh_token`)
- Passwords: Argon2id (48 MiB, t=2, p=1)
- Reset tokens: 32-byte random, SHA-256 hash stored in DB

## Role-based access control (implemented)

- `UserRole = 'user' | 'auctioneer' | 'admin'` in `src/db/types.ts`
- `users.role` column added via migration `003_add_role_to_users.ts` (default `'user'`)
- `signToken(userId, role, type)` — role is embedded in both access and refresh token payloads
- `verifyToken` validates that `role` claim is present
- `authenticate` middleware attaches `req.userRole: UserRole` alongside `req.userId`
- `requireRole(...roles)` in `src/middleware/requireRole.ts` — composable authorization guard, returns 403 if role not in allowed list
- `SafeUser` includes `role`; `GET /auth/me` returns it automatically
- Refresh flow re-uses role from the refresh token payload (no extra DB query)

## API documentation (implemented)

- `src/swagger.ts` — Full OpenAPI 3.0 spec (`OpenAPIV3.Document`), all auth endpoints documented with request/response schemas, examples, security, and error responses
- `openapi-types` installed as a direct dependency for the `OpenAPIV3` types
- `swagger-ui-express` serves the UI at `GET /api-docs`
- Helmet CSP is relaxed only for the `/api-docs` path (inline scripts needed by Swagger UI); all other routes use the default strict policy

## Environment variables required

- DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD
- ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET (≥256-bit random)
- SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, EMAIL_FROM
- FRONTEND_URL, ALLOWED_ORIGINS (comma-separated), NODE_ENV
