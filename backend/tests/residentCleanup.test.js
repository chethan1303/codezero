import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { deleteAdminResidentTestData } from '../src/controllers/adminController.js'
import { AdminNotification } from '../src/models/AdminNotification.js'
import { Comment } from '../src/models/Comment.js'
import { MaintenanceRequest } from '../src/models/MaintenanceRequest.js'
import { User } from '../src/models/User.js'
import { cleanupResidentTestData } from '../src/services/adminService.js'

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

function mockFind(model, documents, expectedFilter) {
  return mock.method(model, 'find', (filter) => {
    assert.deepEqual(filter, expectedFilter)
    return {
      select(fields) {
        assert.equal(fields, '_id')
        return this
      },
      lean() {
        return Promise.resolve(documents)
      },
    }
  })
}

test('resident cleanup removes associated test data but targets only resident accounts', async () => {
  const residentIds = ['resident-1', 'resident-2']
  const requestIds = ['request-1']
  const userFind = mockFind(User, residentIds.map((_id) => ({ _id })), { role: 'Resident' })
  const requestFind = mockFind(
    MaintenanceRequest,
    requestIds.map((_id) => ({ _id })),
    { residentId: { $in: residentIds } },
  )
  const commentDelete = mock.method(Comment, 'deleteMany', async (filter) => {
    assert.deepEqual(filter, {
      $or: [
        { requestId: { $in: requestIds } },
        { authorId: { $in: residentIds } },
      ],
    })
    return { deletedCount: 4 }
  })
  const notificationDelete = mock.method(AdminNotification, 'deleteMany', async (filter) => {
    assert.deepEqual(filter, {
      $or: [
        { requestId: { $in: requestIds } },
        { residentId: { $in: residentIds } },
      ],
    })
    return { deletedCount: 2 }
  })
  const notificationUpdate = mock.method(AdminNotification, 'updateMany', async (filter, update) => {
    assert.deepEqual(filter, { readBy: { $in: residentIds } })
    assert.deepEqual(update, { $pull: { readBy: { $in: residentIds } } })
    return { modifiedCount: 1 }
  })
  const requestDelete = mock.method(MaintenanceRequest, 'deleteMany', async (filter) => {
    assert.deepEqual(filter, { _id: { $in: requestIds } })
    return { deletedCount: 3 }
  })
  const userDelete = mock.method(User, 'deleteMany', async (filter) => {
    assert.deepEqual(filter, { role: 'Resident' })
    return { deletedCount: 2 }
  })

  try {
    assert.deepEqual(await cleanupResidentTestData(), {
      deletedResidents: 2,
      deletedRequests: 3,
      deletedComments: 4,
      deletedNotifications: 2,
    })
  } finally {
    userFind.mock.restore()
    requestFind.mock.restore()
    commentDelete.mock.restore()
    notificationDelete.mock.restore()
    notificationUpdate.mock.restore()
    requestDelete.mock.restore()
    userDelete.mock.restore()
  }
})

test('resident cleanup endpoint is unavailable outside development', async () => {
  const originalEnvironment = process.env.NODE_ENV
  process.env.NODE_ENV = 'production'
  const response = createResponse()
  let nextCalled = false

  try {
    await deleteAdminResidentTestData(
      { body: { confirmation: 'DELETE_RESIDENTS' } },
      response,
      () => { nextCalled = true },
    )
  } finally {
    if (originalEnvironment === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = originalEnvironment
  }

  assert.equal(response.statusCode, 404)
  assert.deepEqual(response.body, { message: 'Not found' })
  assert.equal(nextCalled, false)
})

test('resident cleanup endpoint requires explicit confirmation', async () => {
  const originalEnvironment = process.env.NODE_ENV
  process.env.NODE_ENV = 'development'
  const response = createResponse()
  let nextCalled = false

  try {
    await deleteAdminResidentTestData(
      { body: {} },
      response,
      () => { nextCalled = true },
    )
  } finally {
    if (originalEnvironment === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = originalEnvironment
  }

  assert.equal(response.statusCode, 400)
  assert.match(response.body.message, /DELETE_RESIDENTS/)
  assert.equal(nextCalled, false)
})
