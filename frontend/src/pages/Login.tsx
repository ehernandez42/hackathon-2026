import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import type { AuthUser } from '../types'
import { apiFetch } from '../lib/api-client'
import { apiPaths } from '../lib/api'
import { extractAuthEnvelope } from '../utils/auth'
import { isSellerCapable } from '../utils/roles'
import './Login.css'

type Mode = 'login' | 'register'

interface ApiError {
  error?: string
  message?: string
  details?: Record<string, string[] | undefined>
}

type RegistrationRole = 'buyer' | 'seller'

function getApiErrorMessage(payload: ApiError, fallback: string) {
  if (payload.error && payload.error !== 'Validation failed') {
    return payload.error
  }

  const detailMessages = Object.values(payload.details ?? {})
    .flatMap((messages) => messages ?? [])
    .filter(Boolean)

  if (detailMessages.length > 0) {
    return detailMessages.join(' ')
  }

  return payload.error ?? payload.message ?? fallback
}

export function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<RegistrationRole>('buyer')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const clearMessages = () => {
    setErrorMessage(null)
    setSuccessMessage(null)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    clearMessages()
    setIsLoading(true)

    const normalizedName = name.trim()
    const normalizedEmail = email.trim().toLowerCase()
    const normalizedPassword = password

    try {
      if (mode === 'register') {
        const res = await apiFetch(apiPaths.auth.register(), {
          method: 'POST',
          body: JSON.stringify({
            name: normalizedName,
            email: normalizedEmail,
            password: normalizedPassword,
            role,
          }),
        })
        const data = (await res.json()) as ApiError & { message?: string }

        if (!res.ok) {
          setErrorMessage(getApiErrorMessage(data, 'Registration failed'))
          return
        }

        setSuccessMessage('Account created! Please sign in.')
        setMode('login')
        setName(normalizedName)
        setEmail(normalizedEmail)
        setPassword('')
      } else {
        const res = await apiFetch(apiPaths.auth.login(), {
          method: 'POST',
          body: JSON.stringify({
            email: normalizedEmail,
            password: normalizedPassword,
          }),
        })
        const payload = (await res.json()) as ApiError & {
          accessToken?: string
          user?: AuthUser
        }

        if (!res.ok) {
          setErrorMessage(getApiErrorMessage(payload, 'Login failed'))
          return
        }

        const { accessToken, user } = extractAuthEnvelope(payload)

        if (accessToken && user) {
          login(accessToken, user)
          navigate(isSellerCapable(user) ? '/seller/dashboard' : '/lobby')
        } else {
          setErrorMessage('Login succeeded, but the auth payload was incomplete.')
        }
      }
    } catch(error) {
      console.log(error)
      setErrorMessage('Network error — please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="login-page">
      <div className="login-card">
        <div className="login-card__header">
          <div className="login-card__logo" aria-hidden="true">
            <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect width="40" height="40" rx="10" fill="var(--accent)" />
              <path
                d="M12 28l4-8 5 6 4-5 5 7H12z"
                fill="white"
                opacity="0.9"
              />
              <circle cx="28" cy="14" r="3" fill="white" opacity="0.9" />
            </svg>
          </div>
          <h1 className="login-card__title">Auction Room</h1>
          <p className="login-card__subtitle">
            {mode === 'login' ? 'Sign in to join live auctions' : 'Create your account'}
          </p>
        </div>

        {errorMessage && (
          <div className="login-card__error" role="alert">
            {errorMessage}
          </div>
        )}

        {successMessage && (
          <div className="login-card__success" role="status">
            {successMessage}
          </div>
        )}

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          {mode === 'register' && (
            <div className="login-form__field">
              <label htmlFor="name" className="login-form__label">
                Display name
              </label>
              <input
                id="name"
                type="text"
                className="login-form__input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                required
                autoComplete="name"
                disabled={isLoading}
              />
            </div>
          )}

          <div className="login-form__field">
            <label htmlFor="email" className="login-form__label">
              Email
            </label>
            <input
              id="email"
              type="email"
              className="login-form__input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              autoComplete="email"
              disabled={isLoading}
            />
          </div>

          {mode === 'register' && (
            <div className="login-form__field">
              <label htmlFor="role" className="login-form__label">
                Role
              </label>
              <select
                id="role"
                className="login-form__input login-form__select"
                value={role}
                onChange={(e) => setRole(e.target.value as RegistrationRole)}
                disabled={isLoading}
              >
                <option value="buyer">Buyer</option>
                <option value="seller">Seller</option>
              </select>
            </div>
          )}

          <div className="login-form__field">
            <label htmlFor="password" className="login-form__label">
              Password
            </label>
            <input
              id="password"
              type="password"
              className="login-form__input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'}
              required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              disabled={isLoading}
            />
          </div>

          <button
            type="submit"
            className="login-form__submit"
            disabled={isLoading}
          >
            {isLoading
              ? mode === 'login'
                ? 'Signing in...'
                : 'Creating account...'
              : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>

        <div className="login-card__toggle">
          {mode === 'login' ? (
            <>
              Don&apos;t have an account?{' '}
              <button
                type="button"
                className="login-card__toggle-btn"
                onClick={() => { setMode('register'); clearMessages() }}
              >
                Register
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                className="login-card__toggle-btn"
                onClick={() => { setMode('login'); clearMessages() }}
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </main>
  )
}
