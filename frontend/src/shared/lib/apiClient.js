const API_BASE_URL = import.meta.env?.VITE_API_URL ?? ''

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function apiRequest(path, options = {}) {
  let response
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        ...(options.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    })
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ApiError('Could not connect to the API. Start the backend and try again.', 0)
    }

    throw error
  }

  if (response.status === 204) {
    return null
  }

  const body = await response.text()
  let result = null

  if (body) {
    try {
      result = JSON.parse(body)
    } catch {
      if (response.ok) {
        throw new ApiError('The API returned an invalid response.', response.status)
      }
    }
  }

  if (!response.ok) {
    throw new ApiError(
      result?.message || `API request failed (${response.status} ${response.statusText})`,
      response.status,
    )
  }

  if (result === null) {
    throw new ApiError('The API returned an empty response.', response.status)
  }

  return result
}