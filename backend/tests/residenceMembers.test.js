import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { getAdminResidenceMembers } from '../src/controllers/adminController.js'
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

test('residence members endpoint groups residents and admins with safe fields', async () => {
  const users = [
    {
      _id: 'resident-id',
      name: 'Resident Name',
      email: 'resident@example.com',
      residenceCode: '001204',
      roomNo: 'B-204',
      role: 'Resident',
      passwordHash: 'secret',
    },
    {
      _id: 'admin-id',
      name: 'Admin Name',
      email: 'admin@example.com',
      residenceCode: '001204',
      role: 'Admin',
      passwordHash: 'secret',
    },
  ]
  const query = {
    select(fields) {
      assert.equal(fields, 'name email role roomNo residenceCode')
      return this
    },
    sort(sort) {
      assert.deepEqual(sort, { role: 1, name: 1, _id: 1 })
      return this
    },
    lean() {
      return Promise.resolve(users)
    },
  }
  const find = mock.method(User, 'find', (filter) => {
    assert.deepEqual(filter, { residenceCode: '001204' })
    return query
  })
  const response = createResponse()

  try {
    await getAdminResidenceMembers(
      { params: { residenceCode: ' 001204 ' } },
      response,
      (error) => { throw error },
    )
  } finally {
    find.mock.restore()
  }

  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.body, {
    residenceCode: '001204',
    residents: [{
      id: 'resident-id',
      name: 'Resident Name',
      email: 'resident@example.com',
      role: 'Resident',
      roomNo: 'B-204',
    }],
    admins: [{
      id: 'admin-id',
      name: 'Admin Name',
      email: 'admin@example.com',
      role: 'Admin',
    }],
  })
  assert.equal(JSON.stringify(response.body).includes('passwordHash'), false)
})

test('residence members endpoint rejects anything other than six digits', async () => {
  const find = mock.method(User, 'find', () => {
    throw new Error('Member query should not run for invalid code')
  })
  const response = createResponse()

  try {
    await getAdminResidenceMembers(
      { params: { residenceCode: '12A456' } },
      response,
      (error) => { throw error },
    )
  } finally {
    find.mock.restore()
  }

  assert.equal(response.statusCode, 400)
  assert.match(response.body.message, /exactly six digits/)
})
