import type { AuthUser } from '../types'

interface AuthEnvelope {
  accessToken?: string
  user?: AuthUser
}

function isAuthUser(value: unknown): value is AuthUser {
  if (!value || typeof value !== 'object') return false

  const candidate = value as Partial<AuthUser>
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.email === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.role === 'string' &&
    Array.isArray(candidate.roles) &&
    candidate.roles.every((role) => typeof role === 'string')
  )
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
}

export function extractAuthEnvelope(payload: unknown): AuthEnvelope {
  const root = asRecord(payload)
  if (!root) return {}

  const directUser = isAuthUser(root.user) ? root.user : undefined
  if (typeof root.accessToken === 'string' || directUser) {
    return {
      accessToken: typeof root.accessToken === 'string' ? root.accessToken : undefined,
      user: directUser,
    }
  }

  const nestedCandidates = [root.data, root.session, root.result]

  for (const candidate of nestedCandidates) {
    const nested = asRecord(candidate)
    if (!nested) continue

    if (typeof nested.accessToken === 'string' || isAuthUser(nested.user)) {
      return {
        accessToken: typeof nested.accessToken === 'string' ? nested.accessToken : undefined,
        user: isAuthUser(nested.user) ? nested.user : undefined,
      }
    }
  }

  return {}
}
