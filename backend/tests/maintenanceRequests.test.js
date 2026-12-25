import assert from 'node:assert/strict'
import test from 'node:test'
import mongoose from 'mongoose'
import { requireRole } from '../src/middleware/requireRole.js'
import { MaintenanceRequest } from '../src/models/MaintenanceRequest.js'
import { User } from '../src/models/User.js'
import {
  validateAdminRoomNumber,
  validateAdminRoomRequestsQuery,
  validateAdminRoomsQuery,
} from '../src/validators/adminValidators.js'
import { getStatusTransitionError } from '../src/services/requestStatusService.js'
import {
  validateCreateRequestInput,
  validateRequestQuery,
  validateStatusInput,
  validateUpdateRequestInput,
} from '../src/validators/maintenanceRequestValidators.js'

const validRequest = {
  title: 'Leaking kitchen faucet',
  description: 'Water is dripping beneath the kitchen sink.',
  category: 'Plumbing',
  priority: 'High',
  roomNumber: 'A-204',
  phoneNumber: '+14155552671',
}

test('create validation accepts supported fields and trims text', () => {
  const result = validateCreateRequestInput({
    ...validRequest,
    title: '  Leaking kitchen faucet  ',
    aiSuggestion: '  Check the faucet seal  ',
    aiAccepted: true,
  })

  assert.deepEqual(result.errors, {})
  assert.equal(result.values.title, 'Leaking kitchen faucet')
  assert.equal(result.values.aiSuggestion, 'Check the faucet seal')
  assert.equal(result.values.aiAccepted, true)
})

test('request creation canonicalizes alternate room input formats', () => {
  for (const roomNumber of ['B-204', 'b204', ' B 204 ']) {
    const result = validateCreateRequestInput({ ...validRequest, roomNumber })
    assert.deepEqual(result.errors, {})
    assert.equal(result.values.roomNumber, 'B-204')
  }
  assert.ok(validateCreateRequestInput({ ...validRequest, roomNumber: 'B-20' }).errors.roomNumber)
})

test('create validation requires and normalizes a contact phone number', () => {
  const formattedPhone = validateCreateRequestInput({
    ...validRequest,
    phoneNumber: '+1 (415) 555-2671',
  })
  assert.deepEqual(formattedPhone.errors, {})
  assert.equal(formattedPhone.values.phoneNumber, '+14155552671')
  assert.ok(validateCreateRequestInput({
    ...validRequest,
    phoneNumber: '555-123',
  }).errors.phoneNumber)
  assert.ok(validateCreateRequestInput({
    title: validRequest.title,
    description: validRequest.description,
    category: validRequest.category,
    priority: validRequest.priority,
    roomNumber: validRequest.roomNumber,
  }).errors.phoneNumber)
})

test('create validation rejects invalid fields and unknown ownership fields', () => {
  const result = validateCreateRequestInput({
    ...validRequest,
    priority: 'Urgent',
    status: 'Resolved',
    residentId: new mongoose.Types.ObjectId().toString(),
  })

  assert.ok(result.errors.priority)
  assert.ok(result.errors.status)
  assert.ok(result.errors.residentId)
})

test('update validation requires editable fields and disallows status changes', () => {
  assert.ok(validateUpdateRequestInput({}).errors.body)
  assert.ok(validateUpdateRequestInput({ status: 'Resolved' }).errors.status)
  assert.deepEqual(validateUpdateRequestInput({ title: 'Updated title' }).errors, {})
  assert.deepEqual(
    validateUpdateRequestInput({ phoneNumber: '(415) 555-2671' }).values.phoneNumber,
    '4155552671',
  )
})

test('query validation normalizes empty filters and validates paging', () => {
  const result = validateRequestQuery({
    status: '',
    category: '',
    priority: '',
    search: ' leak ',
    sort: 'priority',
    page: '2',
    limit: '25',
  })

  assert.deepEqual(result.errors, {})
  assert.equal(result.values.status, undefined)
  assert.equal(result.values.search, 'leak')
  assert.equal(result.values.page, 2)
  assert.equal(result.values.limit, 25)
  assert.ok(validateRequestQuery({ status: 'Unknown' }).errors.status)
  assert.ok(validateRequestQuery({ limit: '101' }).errors.limit)
})

test('status validation accepts lifecycle states and rejects extra fields', () => {
  assert.deepEqual(validateStatusInput({ status: 'In Progress' }).errors, {})
  assert.ok(validateStatusInput({ status: 'Unknown' }).errors.status)
  assert.ok(validateStatusInput({ status: 'Resolved', changedBy: 'client' }).errors.changedBy)
})

test('maintenance request schema requires owner, room, and core request fields', async () => {
  const userId = new mongoose.Types.ObjectId()
  const request = new MaintenanceRequest({
    ...validRequest,
    residentId: userId,
    history: [{ status: 'Open', changedBy: userId }],
  })

  await request.validate()
  assert.equal(request.roomNumber, 'A-204')

  const alternateRoom = new MaintenanceRequest({
    ...validRequest,
    roomNumber: 'b204',
    residentId: userId,
    history: [{ status: 'Open', changedBy: userId }],
  })
  await alternateRoom.validate()
  assert.equal(alternateRoom.roomNumber, 'B-204')

  const invalidRequest = new MaintenanceRequest({ ...validRequest })
  await assert.rejects(invalidRequest.validate(), (error) => Boolean(error.errors.residentId))
})

test('status transitions enforce role, ownership, and lifecycle', () => {
  assert.equal(getStatusTransitionError({
    currentStatus: 'Open',
    targetStatus: 'In Progress',
    userRole: 'Admin',
    owner: false,
  }), null)

  for (const status of ['Uploading', 'Failed']) {
    assert.equal(getStatusTransitionError({
      currentStatus: 'Open',
      targetStatus: 'In Progress',
      userRole: 'Admin',
      owner: false,
      images: [{ status }],
    }).statusCode, 409)
  }

  assert.equal(getStatusTransitionError({
    currentStatus: 'Open',
    targetStatus: 'In Progress',
    userRole: 'Admin',
    owner: false,
    images: [{ status: 'Uploaded' }],
  }), null)

  assert.equal(getStatusTransitionError({
    currentStatus: 'Open',
    targetStatus: 'In Progress',
    userRole: 'Resident',
    owner: true,
  }).statusCode, 403)

  assert.equal(getStatusTransitionError({
    currentStatus: 'Resolved',
    targetStatus: 'Closed',
    userRole: 'Resident',
    owner: true,
  }), null)

  assert.equal(getStatusTransitionError({
    currentStatus: 'Resolved',
    targetStatus: 'Open',
    userRole: 'Resident',
    owner: true,
  }), null)

  assert.equal(getStatusTransitionError({
    currentStatus: 'Resolved',
    targetStatus: 'Closed',
    userRole: 'Resident',
    owner: false,
  }).statusCode, 403)

  assert.equal(getStatusTransitionError({
    currentStatus: 'Open',
    targetStatus: 'Resolved',
    userRole: 'Admin',
    owner: false,
  }).statusCode, 409)
})

test('admin room queries validate supported filters and canonical room numbers', () => {
  const rooms = validateAdminRoomsQuery({
    filter: 'active',
    search: ' b-2 ',
    sort: 'urgent',
  })
  assert.deepEqual(rooms.errors, {})
  assert.equal(rooms.values.search, 'b-2')
  assert.ok(validateAdminRoomsQuery({ sort: 'oldest' }).errors.sort)

  const requests = validateAdminRoomRequestsQuery({
    status: 'Resolved',
    category: 'Plumbing',
    priority: 'High',
  })
  assert.deepEqual(requests.errors, {})
  assert.ok(validateAdminRoomRequestsQuery({ priority: 'Urgent' }).errors.priority)
  assert.equal(validateAdminRoomNumber(' b204 ').value, 'B-204')
  assert.ok(validateAdminRoomNumber('B-20').error)
})

test('user schema normalizes room values before persistence', async () => {
  const user = new User({
    name: 'Resident',
    email: 'resident@example.com',
    residenceCode: '001204',
    roomNo: ' b 204 ',
    passwordHash: 'hash',
  })

  assert.equal(user.roomNo, 'B-204')
  await user.validate()
})

test('maintenance request schema requires a phone and allows at most four images', async () => {
  const userId = new mongoose.Types.ObjectId()
  const request = new MaintenanceRequest({
    ...validRequest,
    residentId: userId,
    images: Array.from({ length: 4 }, () => ({ status: 'Uploading' })),
  })
  await request.validate()

  request.images.push({ status: 'Uploading' })
  await assert.rejects(request.validate(), (error) => Boolean(error.errors.images))

  const missingPhone = new MaintenanceRequest({
    ...validRequest,
    phoneNumber: undefined,
    residentId: userId,
  })
  await assert.rejects(missingPhone.validate(), (error) => Boolean(error.errors.phoneNumber))
})

test('admin user schema requires a residence code but no room number', async () => {
  const admin = new User({
    name: 'Admin',
    email: 'admin@example.com',
    residenceCode: '001204',
    passwordHash: 'hash',
    role: 'Admin',
  })

  await admin.validate()
  assert.equal(admin.roomNo, undefined)
})

test('admin role middleware accepts the persisted Admin role case-insensitively', () => {
  let nextCalled = false
  const middleware = requireRole('admin')
  middleware({
    authUser: { role: 'Admin' },
  }, {
    status() {
      throw new Error('Admin should be allowed')
    },
    json() {
      throw new Error('Admin should be allowed')
    },
  }, () => {
    nextCalled = true
  })

  assert.equal(nextCalled, true)
})

test('admin role middleware rejects residents', () => {
  let statusCode
  let message
  const middleware = requireRole('admin')
  middleware({
    authUser: { role: 'Resident' },
  }, {
    status(code) {
      statusCode = code
      return this
    },
    json(body) {
      message = body.message
    },
  }, () => {
    throw new Error('Residents must not be allowed')
  })

  assert.equal(statusCode, 403)
  assert.match(message, /permission/)
})