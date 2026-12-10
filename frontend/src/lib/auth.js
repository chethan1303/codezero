const API_BASE_URL = import.meta.env.VITE_API_URL ?? ''

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function authRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}/api/auth${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  if (response.status === 204) {
    return null
  }

  const result = await response.json()

  if (!response.ok) {
    throw new ApiError(result.message || 'Request failed', response.status)
  }

  return result
}
