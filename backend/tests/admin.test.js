import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { getAdminRoomResidents } from '../src/controllers/adminController.js'
import { User } from '../src/models/User.js'
import { generateTrendSummary } from '../src/services/trendSummaryService.js'

const sampleStats = {
  total: 8,
  byStatus: {
    Open: 4,
    'In Progress': 2,
    Resolved: 1,
    Closed: 1,
  },
  byCategory: {
    Plumbing: 3,
    Electrical: 2,
    HVAC: 1,
    Appliance: 1,
    General: 1,
  },
  activeHighPriorityCount: 2,
}

test('admin insights generate a validated AI summary from aggregate statistics', async () => {
  let promptMessages
  const result = await generateTrendSummary({
    getStats: async () => sampleStats,
    requestCompletion: async (messages) => {
      promptMessages = messages
      return '```json\n{"summary":"Six requests are active, including two high-priority items."}\n```'
    },
  })

  assert.deepEqual(result, {
    aiAvailable: true,
    summary: 'Six requests are active, including two high-priority items.',
  })
  assert.deepEqual(JSON.parse(promptMessages[1].content), sampleStats)
})

test('admin insights fall back to a data-based summary for invalid or unavailable AI output', async () => {
  for (const response of ['not JSON', '{"summary":""}', undefined]) {
    const result = await generateTrendSummary({
      getStats: async () => sampleStats,
      requestCompletion: async () => response,
    })

    assert.deepEqual(result, {
      aiAvailable: false,
      summary: 'AI trend generation is unavailable. 8 maintenance requests recorded. 6 are active, including 2 high-priority requests.',
    })
  }
})

function createResponse() {
  return {
    statusCode: 200,
    body: undefined,
    status(statusCode) {
      this.statusCode = statusCode
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
}

test('admin room residents endpoint returns only safe resident fields', async () => {
  const residents = [{
    _id: 'resident-id',
    name: 'Alex Resident',
    email: 'alex@example.com',
    roomNo: 'B-204',
    passwordHash: 'must-not-be-returned',
  }]
  const query = {
    select(fields) {
      assert.equal(fields, 'name email roomNo')
      return this
    },
    sort(order) {
      assert.deepEqual(order, { name: 1, _id: 1 })
      return this
    },
    lean() {
      return Promise.resolve(residents)
    },
  }
  const find = mock.method(User, 'find', (filter) => {
    assert.deepEqual(filter, { roomNo: 'B-204', role: 'Resident' })
    return query
  })
  const response = createResponse()
  let nextError

  try {
    await getAdminRoomResidents(
      { params: { roomNumber: 'b 204' } },
      response,
      (error) => { nextError = error },
    )
  } finally {
    find.mock.restore()
  }

  assert.equal(nextError, undefined)
  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.body, {
    roomNumber: 'B-204',
    residents: [{
      id: 'resident-id',
      name: 'Alex Resident',
      email: 'alex@example.com',
      roomNo: 'B-204',
    }],
  })
})

test('admin room residents endpoint returns an empty list when no residents match', async () => {
  const query = {
    select() {
      return this
    },
    sort() {
      return this
    },
    lean() {
      return Promise.resolve([])
    },
  }
  const find = mock.method(User, 'find', () => query)
  const response = createResponse()

  try {
    await getAdminRoomResidents(
      { params: { roomNumber: 'C-301' } },
      response,
      (error) => { throw error },
    )
  } finally {
    find.mock.restore()
  }

  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.body, { roomNumber: 'C-301', residents: [] })
})

test('admin room residents endpoint rejects invalid room numbers', async () => {
  const find = mock.method(User, 'find', () => {
    throw new Error('Resident query should not run for an invalid room')
  })
  const response = createResponse()

  try {
    await getAdminRoomResidents(
      { params: { roomNumber: 'B-20' } },
      response,
      (error) => { throw error },
    )
  } finally {
    find.mock.restore()
  }

  assert.equal(response.statusCode, 400)
  assert.match(response.body.message, /block letter and a three-digit number/)
})