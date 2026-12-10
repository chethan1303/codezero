import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createMaintenanceRequest,
  createMaintenanceRequestComment,
  deleteMaintenanceRequest,
  getMaintenanceRequest,
  listMaintenanceRequests,
  listMaintenanceRequestComments,
  updateMaintenanceRequest,
  updateMaintenanceRequestStatus,
  sendMaintenanceRequestReminder,
} from '../src/features/requests/services/maintenanceRequestService.js'

function withFetch(responseBody, status = 200) {
  const originalFetch = globalThis.fetch
  let request
  globalThis.fetch = async (url, options) => {
    request = { url: String(url), options }
    return new Response(status === 204 ? null : JSON.stringify(responseBody), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  }
  return {
    get request() {
      return request
    },
    restore() {
      globalThis.fetch = originalFetch
    },
  }
}

test('list serializes server filters and normalizes request fields', async () => {
  const fetchMock = withFetch({
    requests: [{
      _id: 'request-id',
      title: 'Leaking faucet',
      roomNumber: 'A-204',
      history: [],
    }],
    meta: { page: 1, limit: 20, total: 1, pages: 1 },
  })

  try {
    const result = await listMaintenanceRequests({
      query: ' faucet ',
      status: 'Open',
      category: 'Plumbing',
      priority: 'High',
      sort: 'priority',
    })

    const url = new URL(fetchMock.request.url, 'http://localhost')
    assert.equal(url.pathname, '/api/requests')
    assert.equal(url.searchParams.get('search'), 'faucet')
    assert.equal(url.searchParams.get('status'), 'Open')
    assert.equal(url.searchParams.get('category'), 'Plumbing')
    assert.equal(url.searchParams.get('priority'), 'High')
    assert.equal(url.searchParams.get('sort'), 'priority')
    assert.equal(url.searchParams.get('page'), '1')
    assert.equal(fetchMock.request.options.credentials, 'include')
    assert.equal(result.requests[0].id, 'request-id')
    assert.equal(result.requests[0].roomNo, 'A-204')
  } finally {
    fetchMock.restore()
  }
})

test('delete and status changes use their dedicated API endpoints', async () => {
  const fetchMock = withFetch(null, 204)

  try {
    await deleteMaintenanceRequest('request-id')
    assert.equal(fetchMock.request.options.method, 'DELETE')
    assert.equal(fetchMock.request.url, '/api/requests/request-id')

    fetchMock.restore()
    const statusFetch = withFetch({ _id: 'request-id', status: 'Closed' })
    try {
      await updateMaintenanceRequestStatus('request-id', 'Closed')
      assert.equal(statusFetch.request.options.method, 'PATCH')
      assert.equal(statusFetch.request.url, '/api/requests/request-id/status')
      assert.deepEqual(JSON.parse(statusFetch.request.options.body), { status: 'Closed' })
    } finally {
      statusFetch.restore()
    }
  } finally {
    fetchMock.restore()
  }
})

test('create and update translate the form room field to roomNumber', async () => {
  const fetchMock = withFetch({ _id: 'request-id', roomNumber: 'A-204' })

  try {
    await createMaintenanceRequest({ title: 'Leak', roomNo: 'A-204' })
    assert.equal(fetchMock.request.options.method, 'POST')
    assert.deepEqual(JSON.parse(fetchMock.request.options.body), {
      title: 'Leak',
      roomNumber: 'A-204',
    })

    await updateMaintenanceRequest('request-id', { roomNo: 'B-10' })
    assert.equal(fetchMock.request.options.method, 'PATCH')
    assert.equal(fetchMock.request.url, '/api/requests/request-id')
    assert.deepEqual(JSON.parse(fetchMock.request.options.body), { roomNumber: 'B-10' })
  } finally {
    fetchMock.restore()
  }
})

test('detail normalizes populated status history actors', async () => {
  const fetchMock = withFetch({
    _id: 'request-id',
    history: [{
      status: 'Open',
      changedBy: { name: 'Resident Name' },
      changedAt: '2026-01-01T00:00:00.000Z',
    }],
  })

  try {
    const request = await getMaintenanceRequest('request-id')
    assert.equal(request.history[0].changedBy, 'Resident Name')
    assert.equal(request.history[0].status, 'Open')
  } finally {
    fetchMock.restore()
  }
})

test('comments use the nested request comment endpoints', async () => {
  const fetchMock = withFetch({ comments: [{ id: 'comment-id' }] })

  try {
    const result = await listMaintenanceRequestComments('request/id')
    assert.equal(fetchMock.request.url, '/api/requests/request%2Fid/comments')
    assert.deepEqual(result.comments, [{ id: 'comment-id' }])

    await createMaintenanceRequestComment('request/id', 'Work has started.')
    assert.equal(fetchMock.request.options.method, 'POST')
    assert.equal(fetchMock.request.url, '/api/requests/request%2Fid/comments')
    assert.deepEqual(JSON.parse(fetchMock.request.options.body), {
      content: 'Work has started.',
    })
  } finally {
    fetchMock.restore()
  }
})

test('resident reminder uses the request reminder endpoint', async () => {
  const fetchMock = withFetch({ remindedAt: '2026-12-10T00:00:00.000Z' })

  try {
    await sendMaintenanceRequestReminder('request-id')
    assert.equal(fetchMock.request.url, '/api/requests/request-id/reminders')
    assert.equal(fetchMock.request.options.method, 'POST')
  } finally {
    fetchMock.restore()
  }
})
