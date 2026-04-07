export async function apiFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers)

  if (!headers.has('Content-Type') && init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  return fetch(path, {
    credentials: 'include',
    ...init,
    headers,
  })
}
