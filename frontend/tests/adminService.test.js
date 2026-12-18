import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getAdminInsights,
  listAdminNotifications,
  markAdminNotificationRead,
  getAdminRoomRequests,
  getAdminRoomResidents,
  getAdminResidenceMembers,
  getAdminRooms,
  getAdminStats,
  updateRequestReminderThreshold,
} from '../src/features/admin/services/adminService.js'

function withFetch(responseBody) {
  const originalFetch = globalThis.fetch
  let request
  globalThis.fetch = async (url, options) => {
    request = { url: String(url), options }
    return new Response(JSON.stringify(responseBody), {
      status: 200,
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

test('admin service calls the dashboard stats and insights endpoints', async () => {
  const fetchMock = withFetch({ total: 1 })

  try {
    await getAdminStats()
    assert.equal(fetchMock.request.url, '/api/admin/stats')

    await getAdminInsights()
    assert.equal(fetchMock.request.url, '/api/admin/insights')
    assert.equal(fetchMock.request.options.method, 'POST')
    assert.equal(fetchMock.request.options.credentials, 'include')
  } finally {
    fetchMock.restore()
  }
})

test('room list serializes filter, search, and sort options', async () => {
  const fetchMock = withFetch({ rooms: [] })

  try {
    await getAdminRooms({
      filter: 'active',
      search: ' B-20 ',
      sort: 'urgent',
    })
    const url = new URL(fetchMock.request.url, 'http://localhost')
    assert.equal(url.pathname, '/api/admin/rooms')
    assert.equal(url.searchParams.get('filter'), 'active')
    assert.equal(url.searchParams.get('search'), 'B-20')
    assert.equal(url.searchParams.get('sort'), 'urgent')
  } finally {
    fetchMock.restore()
  }
})

test('room details encode the room and serialize request filters', async () => {
  const fetchMock = withFetch({ roomNumber: 'B-204', requests: [] })

  try {
    await getAdminRoomRequests('B 204', {
      status: 'In Progress',
      category: 'Plumbing',
      priority: 'High',
    })
    const url = new URL(fetchMock.request.url, 'http://localhost')
    assert.equal(url.pathname, '/api/admin/rooms/B%20204/requests')
    assert.equal(url.searchParams.get('status'), 'In Progress')
    assert.equal(url.searchParams.get('category'), 'Plumbing')
    assert.equal(url.searchParams.get('priority'), 'High')
  } finally {
    fetchMock.restore()
  }
})

test('room residents use the selected room number in the API path', async () => {
  const fetchMock = withFetch({ roomNumber: 'B-204', residents: [] })

  try {
    await getAdminRoomResidents('B 204')
    assert.equal(
      fetchMock.request.url,
      '/api/admin/rooms/B%20204/residents',
    )
  } finally {
    fetchMock.restore()
  }
})

test('residence member request encodes the residence code in the API path', async () => {
  const fetchMock = withFetch({ residenceCode: '001204', residents: [], admins: [] })

  try {
    await getAdminResidenceMembers('001204')
    assert.equal(
      fetchMock.request.url,
      '/api/admin/residences/001204/members',
    )
  } finally {
    fetchMock.restore()
  }
})

test('admin can configure reminder thresholds and manage reminder notifications', async () => {
  const fetchMock = withFetch({ notifications: [], unreadCount: 0 })

  try {
    await updateRequestReminderThreshold('request-id', 48)
    assert.equal(
      fetchMock.request.url,
      '/api/admin/requests/request-id/reminder-threshold',
    )
    assert.equal(fetchMock.request.options.method, 'PATCH')
    assert.deepEqual(JSON.parse(fetchMock.request.options.body), {
      reminderAfterHours: 48,
    })

    await listAdminNotifications()
    assert.equal(fetchMock.request.url, '/api/admin/notifications')

    await markAdminNotificationRead('notification-id')
    assert.equal(
      fetchMock.request.url,
      '/api/admin/notifications/notification-id/read',
    )
    assert.equal(fetchMock.request.options.method, 'PATCH')
  } finally {
    fetchMock.restore()
  }
})
