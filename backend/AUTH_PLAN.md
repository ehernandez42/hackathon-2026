# Authentication Plan

This project is not implementing auth yet. This file is a planning note for the first pass of backend authentication using JWT, including secure password reset.

## Goal

Add user authentication from frontend to backend with:

- user registration
- user login
- JWT-based access control (access + refresh tokens)
- protected backend routes
- secure password reset via email

## Current Database Context

The app uses Postgres with Kysely.

### `hackathon.users` table

- `id` — DB-generated UUID (primary key)
- `email` — unique, stored lowercase
- `password_hash` — hashed password (Argon2id)
- `name` — required
- `created_at` — DB-generated timestamp

### `hackathon.password_reset_tokens` table (new)

- `id` — DB-generated UUID (primary key)
- `user_id` — FK → `users.id`
- `token_hash` — SHA-256 hash of the reset token (never store the raw token)
- `expires_at` — timestamp, 1 hour from creation
- `used_at` — nullable timestamp, set when the token is consumed
- `created_at` — DB-generated timestamp

Index on `token_hash` for fast lookups. A user may have multiple outstanding tokens; only the most recent unused, unexpired one is valid.

## Auth Flow

### Register

`POST /auth/register`

Expected body:

```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "plain text from client (min 8 chars)"
}
```

Backend steps:

1. Validate input with Zod (name non-empty, email valid, password ≥ 8 characters).
2. Normalize email to lowercase and trim whitespace.
3. Hash the password with Argon2id.
4. Insert the user into `hackathon.users` (use `ON CONFLICT (email) DO NOTHING` to avoid leaking whether an email is already registered — return the same generic success message either way).
5. Do **not** auto-issue tokens on registration. Require the user to log in.
6. Return `{ message: "If that email is available, your account has been created." }`.

### Login

`POST /auth/login`

Expected body:

```json
{
  "email": "jane@example.com",
  "password": "plain text from client"
}
```

Backend steps:

1. Validate input.
2. Normalize email to lowercase.
3. Find the user by email.
4. If user not found, still run a dummy Argon2id verify (constant-time protection against timing attacks), then return a generic `401 Invalid email or password`.
5. Compare the submitted password with `password_hash` using Argon2id verify.
6. If invalid, return the same generic `401`.
7. If valid, issue a **short-lived access token** (15 min) and a **refresh token** (7 days) as an `httpOnly`, `Secure`, `SameSite=Strict` cookie.
8. Return the access token in the response body and a safe user payload.

### Refresh

`POST /auth/refresh`

Backend steps:

1. Read the refresh token from the `httpOnly` cookie.
2. Verify the refresh token signature and expiration.
3. Issue a new access token (15 min).
4. Optionally rotate the refresh token (issue a new one, invalidate the old).
5. Return the new access token.

### Authenticated Requests

Frontend sends:

```http
Authorization: Bearer <access_token>
```

Backend steps:

1. Read the `Authorization` header.
2. Extract the bearer token.
3. Verify signature and expiration using the access token secret.
4. Attach the authenticated user id to the request object.
5. Allow protected route handlers to continue.

### Password Reset — Request

`POST /auth/forgot-password`

Expected body:

```json
{
  "email": "jane@example.com"
}
```

Backend steps:

1. Validate input and normalize email.
2. Look up the user by email.
3. **Always return the same success response** regardless of whether the email exists (prevents email enumeration).
4. If the user exists:
   a. Generate a cryptographically random 32-byte token using `crypto.randomBytes`.
   b. Hash the token with SHA-256 before storing it in `hackathon.password_reset_tokens`.
   c. Set `expires_at` to 1 hour from now.
   d. Send an email containing a reset link: `{FRONTEND_URL}/reset-password?token={raw_token}&email={email}`.
5. Return `{ message: "If that email is registered, you will receive a reset link." }`.

### Password Reset — Confirm

`POST /auth/reset-password`

Expected body:

```json
{
  "email": "jane@example.com",
  "token": "the raw token from the email link",
  "new_password": "new password (min 8 chars)"
}
```

Backend steps:

1. Validate input (email, token present, new_password ≥ 8 characters).
2. Normalize email. Hash the submitted token with SHA-256.
3. Look up the reset record by `token_hash` where `used_at IS NULL` and `expires_at > now()`.
4. If no valid record found, return a generic `400 Invalid or expired reset link`.
5. Verify the record's `user_id` matches the user found by email.
6. Hash the new password with Argon2id.
7. In a single transaction:
   a. Update the user's `password_hash`.
   b. Set `used_at = now()` on the reset token record.
   c. Optionally invalidate all other reset tokens for that user.
8. Return `{ message: "Password has been reset. Please log in." }`.

## Backend Endpoints

| Method | Path                    | Auth     | Description                       |
| ------ | ----------------------- | -------- | --------------------------------- |
| POST   | `/auth/register`        | Public   | Create a new account              |
| POST   | `/auth/login`           | Public   | Log in, receive tokens            |
| POST   | `/auth/refresh`         | Cookie   | Get a new access token            |
| POST   | `/auth/logout`          | Cookie   | Clear the refresh token cookie    |
| GET    | `/auth/me`              | Bearer   | Return the authenticated user     |
| POST   | `/auth/forgot-password` | Public   | Request a password reset email    |
| POST   | `/auth/reset-password`  | Public   | Consume reset token, set new pass |

## JWT Configuration

### Access Token

- Signed with `ACCESS_TOKEN_SECRET` (env var, ≥ 256-bit random value).
- Algorithm: HS256.
- Expiry: **15 minutes**.
- Payload (keep minimal):

```json
{
  "sub": "user-uuid",
  "type": "access"
}
```

### Refresh Token

- Signed with `REFRESH_TOKEN_SECRET` (separate env var, ≥ 256-bit random value).
- Algorithm: HS256.
- Expiry: **7 days**.
- Delivered as an `httpOnly`, `Secure`, `SameSite=Strict` cookie (never exposed to JavaScript).
- Payload:

```json
{
  "sub": "user-uuid",
  "type": "refresh"
}
```

Do **not** put email or other PII in token payloads.

## Security Checklist

### Password Storage
- Use **Argon2id** with recommended parameters (memory ≥ 47 MiB, iterations ≥ 1, parallelism ≥ 1). Fall back to bcrypt (cost ≥ 12) only if Argon2 is unavailable.
- Never store, log, or return raw passwords or password hashes.

### Password Requirements
- Minimum 8 characters (NIST SP 800-63B guidance).
- No arbitrary complexity rules (no forced uppercase/symbol requirements — they reduce usability without improving security).
- Optionally check against a list of breached passwords (e.g., via the HaveIBeenPwned k-anonymity API) as a later enhancement.

### Token Security
- Access and refresh tokens use **separate secrets**.
- Access tokens are short-lived (15 min) to limit damage from leaks.
- Refresh tokens travel only in `httpOnly` cookies — never in `localStorage` or response bodies.
- The `POST /auth/logout` endpoint clears the refresh cookie.

### Password Reset Security
- Reset tokens are **cryptographically random** (32 bytes via `crypto.randomBytes`).
- Only the **SHA-256 hash** of the token is stored in the database (if the DB is compromised, raw tokens are not exposed).
- Tokens expire after **1 hour** and are single-use (`used_at` prevents replay).
- Responses never reveal whether an email exists in the system.

### Rate Limiting
- Apply rate limiting to `/auth/login`, `/auth/register`, `/auth/forgot-password`, and `/auth/reset-password`.
- Suggested: 5 attempts per IP per 15-minute window on login; 3 per hour on forgot-password.
- Use `express-rate-limit` or similar middleware.

### General
- All traffic must be over **HTTPS** in production.
- Use **helmet** middleware to set secure HTTP headers.
- Use **CORS** with an explicit allowlist of frontend origins.
- Never return `password_hash` from any API response — exclude it in all Kysely `select` calls.
- Run a dummy Argon2id verify on failed lookups to prevent **timing-based user enumeration**.
- Validate and sanitize all inputs with **Zod** schemas.

## Libraries

| Purpose           | Library              | Notes                                    |
| ----------------- | -------------------- | ---------------------------------------- |
| Password hashing  | `argon2`             | Argon2id variant, preferred over bcrypt  |
| JWT               | `jose`               | Modern, no native deps, supports ESM     |
| Validation        | `zod`                | Runtime schema validation                |
| Rate limiting     | `express-rate-limit` | Per-IP rate limiting middleware           |
| Secure headers    | `helmet`             | Sets security-related HTTP headers       |
| Email delivery    | `nodemailer`         | For sending password reset emails        |

## Database Migration Needed

Add the `password_reset_tokens` table:

```sql
CREATE TABLE hackathon.password_reset_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES hackathon.users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_password_reset_tokens_hash ON hackathon.password_reset_tokens (token_hash);
```

## Implementation Order

1. Add `password_reset_tokens` migration.
2. Install dependencies (`argon2`, `jose`, `zod`, `express-rate-limit`, `helmet`, `nodemailer`).
3. Create Zod schemas for all auth request bodies.
4. Create `POST /auth/register` route.
5. Create `POST /auth/login` route (with access + refresh tokens).
6. Create `POST /auth/refresh` route.
7. Create `POST /auth/logout` route (clear cookie).
8. Add JWT verification middleware.
9. Create `GET /auth/me` protected route.
10. Create `POST /auth/forgot-password` route.
11. Create `POST /auth/reset-password` route.
12. Add rate limiting to public auth endpoints.
13. Add `helmet` and CORS configuration.
14. Test the full flow end-to-end.
