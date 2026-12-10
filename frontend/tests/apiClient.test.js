import assert from 'node:assert/strict'
import test from 'node:test'
import { ApiError, apiRequest } from '../src/shared/lib/apiClient.js'

test('non-JSON proxy errors become readable API errors', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => new Response('', {
    status: 502,
    statusText: 'Bad Gateway',
  })

  try {
    await assert.rejects(
      apiRequest('/api/auth/register', { method: 'POST' }),
      (error) => error instanceof ApiError
        && error.status === 502
        && error.message.includes('Bad Gateway'),
    )
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('connection failures explain that the backend must be started', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => {
    throw new TypeError('fetch failed')
  }

  try {
    await assert.rejects(
      apiRequest('/api/auth/me'),
      (error) => error instanceof ApiError
        && error.status === 0
        && error.message.includes('Start the backend'),
    )
  } finally {
    globalThis.fetch = originalFetch
  }
})
