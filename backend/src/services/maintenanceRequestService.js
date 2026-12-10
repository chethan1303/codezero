import { MaintenanceRequest } from '../models/MaintenanceRequest.js'
import { getRemindedStageKeys } from './reminderService.js'
import { getStatusTransitionError } from './requestStatusService.js'

const objectIdPattern = /^[a-f\d]{24}$/i
const priorityOrder = ['High', 'Medium', 'Low']

function isValidRequestId(id) {
  return typeof id === 'string' && objectIdPattern.test(id)
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function populateRequest(id) {
  return MaintenanceRequest.findById(id)
    .populate('residentId', 'name email roomNo role')
    .populate('history.changedBy', 'name role')
}

function isOwner(request, user) {
  return request.residentId.equals(user._id)
}

function failure(statusCode, message) {
  return { statusCode, message }
}

export async function listRequests({ user, query }) {
  const filter = {}

  if (user.role !== 'Admin') {
    filter.residentId = user._id
  }
  if (query.status) filter.status = query.status
  if (query.category) filter.category = query.category
  if (query.priority) filter.priority = query.priority
  if (query.search) {
    filter.title = { $regex: escapeRegex(query.search), $options: 'i' }
  }

  const skip = (query.page - 1) * query.limit
  const pipeline = [{ $match: filter }]

  if (query.sort === 'priority') {
    pipeline.push({
      $addFields: {
        _priorityOrder: {
          $switch: {
            branches: priorityOrder.map((priority, order) => ({
              case: { $eq: ['$priority', priority] },
              then: order,
            })),
            default: priorityOrder.length,
          },
        },
      },
    })
    pipeline.push({ $sort: { _priorityOrder: 1, createdAt: -1 } })
  } else {
    pipeline.push({ $sort: { createdAt: -1 } })
  }

  pipeline.push(
    { $skip: skip },
    { $limit: query.limit },
    {
      $addFields: {
        statusSince: {
          $cond: [
            {
              $eq: [
                { $arrayElemAt: ['$history.status', -1] },
                '$status',
              ],
            },
            {
              $ifNull: [
                { $arrayElemAt: ['$history.changedAt', -1] },
                '$createdAt',
              ],
            },
            '$createdAt',
          ],
        },
        reminderAfterHours: { $ifNull: ['$reminderAfterHours', 24] },
      },
    },
    { $project: { history: 0, _priorityOrder: 0 } },
  )

  const [results, total] = await Promise.all([
    MaintenanceRequest.aggregate(pipeline),
    MaintenanceRequest.countDocuments(filter),
  ])
  const requests = await MaintenanceRequest.populate(results, [
    { path: 'residentId', select: 'name email roomNo role' },
  ])
  const remindedStages = await getRemindedStageKeys(requests)

  return {
    requests: requests.map((request) => ({
      ...request,
      reminderSent: remindedStages.has(
        `${String(request._id)}:${request.status}:${new Date(request.statusSince).toISOString()}`,
      ),
    })),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      pages: Math.ceil(total / query.limit),
    },
  }
}

export async function createRequest({ user, values }) {
  const now = new Date()
  const request = await MaintenanceRequest.create({
    ...values,
    residentId: user._id,
    status: 'Open',
    history: [{
      status: 'Open',
      changedBy: user._id,
      changedAt: now,
    }],
  })

  return populateRequest(request._id)
}

export async function getRequestById({ id, user }) {
  if (!isValidRequestId(id)) {
    return failure(400, 'Request ID must be a valid 24-character hexadecimal ObjectId')
  }

  const request = await MaintenanceRequest.findById(id)
  if (!request) return failure(404, 'Request not found')
  if (user.role !== 'Admin' && !isOwner(request, user)) {
    return failure(403, 'You do not have permission to view this request')
  }

  return populateRequest(request._id)
}

export async function updateRequest({ id, user, values }) {
  if (!isValidRequestId(id)) {
    return failure(400, 'Request ID must be a valid 24-character hexadecimal ObjectId')
  }

  const updated = await MaintenanceRequest.findOneAndUpdate(
    { _id: id, residentId: user._id, status: 'Open' },
    { $set: values },
    { new: false, runValidators: true },
  )

  if (!updated) {
    const request = await MaintenanceRequest.findById(id)
    if (!request) return failure(404, 'Request not found')
    if (!isOwner(request, user)) {
      return failure(403, 'Only the owning resident can edit this request')
    }
    if (request.status !== 'Open') {
      return failure(409, 'Only open requests can be edited')
    }
    return failure(409, 'The request changed while being edited; retry the update')
  }

  return populateRequest(id)
}

export async function deleteRequest({ id, user }) {
  if (!isValidRequestId(id)) {
    return failure(400, 'Request ID must be a valid 24-character hexadecimal ObjectId')
  }

  const deleted = await MaintenanceRequest.findOneAndDelete({
    _id: id,
    residentId: user._id,
    status: 'Open',
  })

  if (deleted) return { deleted: true }

  const request = await MaintenanceRequest.findById(id)
  if (!request) return failure(404, 'Request not found')
  if (!isOwner(request, user)) {
    return failure(403, 'Only the owning resident can delete this request')
  }
  if (request.status !== 'Open') {
    return failure(409, 'Only open requests can be deleted')
  }
  return failure(409, 'The request changed while being deleted; retry the request')
}

export async function updateRequestStatus({ id, user, targetStatus }) {
  if (!isValidRequestId(id)) {
    return failure(400, 'Request ID must be a valid 24-character hexadecimal ObjectId')
  }

  const request = await MaintenanceRequest.findById(id)
  if (!request) return failure(404, 'Request not found')

  const owner = isOwner(request, user)
  const transitionError = getStatusTransitionError({
    currentStatus: request.status,
    targetStatus,
    userRole: user.role,
    owner,
  })
  if (transitionError) return transitionError

  const changedAt = new Date()
  const updated = await MaintenanceRequest.findOneAndUpdate(
    { _id: id, status: request.status },
    {
      $set: { status: targetStatus },
      $push: {
        history: {
          status: targetStatus,
          changedBy: user._id,
          changedAt,
        },
      },
    },
    { new: false, runValidators: true },
  )

  if (!updated) {
    return failure(409, 'The request status changed; reload it and retry')
  }

  return populateRequest(id)
}