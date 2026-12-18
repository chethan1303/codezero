import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import { mock, test } from 'node:test'
import { postAdminBulkResidents } from '../src/controllers/adminController.js'
import { User } from '../src/models/User.js'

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

test('bulk resident creation creates valid profiles and reports individual failures safely', async () => {
  const query = {
    select(fields) {
      assert.equal(fields, 'email')
      return this
    },
    lean() {
      return Promise.resolve([{ email: 'existing@example.com' }])
    },
  }
  const find = mock.method(User, 'find', (filter) => {
    assert.deepEqual(filter, {
      email: {
        $in: [
          'first@example.com',
          'existing@example.com',
          'second@example.com',
        ],
      },
    })
    return query
  })
  const hash = mock.method(bcrypt, 'hash', async (password, rounds) => {
    assert.equal(rounds, 12)
    return `hash:${password}`
  })
  const create = mock.method(User, 'create', async (user) => ({
    ...user,
    id: `id-${user.email}`,
  }))
  const response = createResponse()
  const residents = [
    {
      name: 'First Resident',
      email: 'FIRST@example.com',
      residenceCode: '001204',
      roomNo: 'b204',
      password: 'ResidentPass123!',
    },
    {
      name: 'Existing Resident',
      email: 'existing@example.com',
      residenceCode: '001204',
      roomNo: 'B-204',
      password: 'ResidentPass123!',
    },
    {
      name: 'Invalid Resident',
      email: 'invalid@example.com',
      residenceCode: '001204',
      roomNo: 'B-20',
      password: 'ResidentPass123!',
    },
    {
      name: 'Duplicate Resident',
      email: 'first@example.com',
      residenceCode: '001204',
      roomNo: 'B-204',
      password: 'ResidentPass123!',
    },
    {
      name: 'Second Resident',
      email: 'second@example.com',
      residenceCode: '001204',
      roomNo: 'B-204',
      password: 'ResidentPass123!',
    },
  ]

  try {
    await postAdminBulkResidents(
      { body: { residents } },
      response,
      (error) => { throw error },
    )
  } finally {
    find.mock.restore()
    hash.mock.restore()
    create.mock.restore()
  }

  assert.equal(response.statusCode, 201)
  assert.equal(response.body.createdCount, 2)
  assert.equal(response.body.failedCount, 3)
  assert.deepEqual(response.body.results.map(({ status }) => status), [
    'created',
    'failed',
    'failed',
    'failed',
    'created',
  ])
  assert.deepEqual(response.body.results[0].user, {
    id: 'id-first@example.com',
    name: 'First Resident',
    email: 'first@example.com',
    residenceCode: '001204',
    roomNo: 'B-204',
    role: 'Resident',
  })
  assert.ok(response.body.results[1].errors.email)
  assert.ok(response.body.results[2].errors.roomNo)
  assert.match(response.body.results[3].errors.email, /duplicated/)
  assert.equal(JSON.stringify(response.body).includes('password'), false)
  assert.equal(hash.mock.callCount(), 2)
  assert.equal(create.mock.callCount(), 2)
})

test('bulk resident creation rejects missing, empty, and oversized batches', async () => {
  const response = createResponse()
  let nextCalled = false

  await postAdminBulkResidents(
    { body: {} },
    response,
    () => { nextCalled = true },
  )
  assert.equal(response.statusCode, 400)
  assert.match(response.body.message, /non-empty residents array/)
  assert.equal(nextCalled, false)

  const oversizedResponse = createResponse()
  await postAdminBulkResidents(
    { body: { residents: Array.from({ length: 21 }, () => ({})) } },
    oversizedResponse,
    () => { nextCalled = true },
  )
  assert.equal(oversizedResponse.statusCode, 400)
  assert.match(oversizedResponse.body.message, /maximum of 20/)
  assert.equal(nextCalled, false)
})
