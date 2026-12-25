import mongoose from 'mongoose'
import { MaintenanceRequest } from '../models/MaintenanceRequest.js'
import { getRemindedStageKeys } from './reminderService.js'
import { getStatusTransitionError } from './requestStatusService.js'

const objectIdPattern = /^[a-f\d]{24}$/i
const priorityOrder = ['High', 'Medium', 'Low']
const staleImageUploadTimeoutMs = 10 * 60 * 1000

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

export async function uploadRequestImages({ id, user, files }) {
  if (!isValidRequestId(id)) {
    return failure(400, 'Request ID must be a valid 24-character hexadecimal ObjectId')
  }
  if (!Array.isArray(files) || files.length === 0) {
    return failure(400, 'At least one image is required')
  }

  const request = await MaintenanceRequest.findById(id)
  if (!request) return failure(404, 'Request not found')
  if (user.role !== 'Admin' && !isOwner(request, user)) {
    return failure(403, 'You do not have permission to upload images for this request')
  }
  if (request.status !== 'Open') {
    return failure(409, 'Images can only be uploaded while the request is Open')
  }

  const staleUploadCutoff = new Date(Date.now() - staleImageUploadTimeoutMs)
  const retryImages = request.images
    .filter((image) => (
      image.status === 'Failed'
      || (image.status === 'Uploading' && image.startedAt <= staleUploadCutoff)
    ))
    .slice(0, files.length)
  const appendCount = files.length - retryImages.length
  if (files.length > retryImages.length + 4 - request.images.length) {
    return failure(400, 'A request can have no more than 4 images')
  }

  const retrySet = {}
  const retryUnset = {}
  const arrayFilters = []
  const imageUploads = retryImages.map((image, index) => {
    const alias = `retry${index}`
    const startedAt = new Date()
    retrySet[`images.$[${alias}].status`] = 'Uploading'
    retrySet[`images.$[${alias}].startedAt`] = startedAt
    retryUnset[`images.$[${alias}].publicId`] = ''
    retryUnset[`images.$[${alias}].secureUrl`] = ''
    retryUnset[`images.$[${alias}].format`] = ''
    retryUnset[`images.$[${alias}].bytes`] = ''
    arrayFilters.push({
      [`${alias}._id`]: image._id,
      [`${alias}.status`]: image.status,
      [`${alias}.startedAt`]: image.startedAt,
    })
    return { id: image._id, startedAt }
  })

  const newImages = Array.from({ length: appendCount }, () => ({
    _id: new mongoose.Types.ObjectId(),
    status: 'Uploading',
    startedAt: new Date(),
  }))
  imageUploads.push(...newImages.map((image) => ({
    id: image._id,
    startedAt: image.startedAt,
  })))
  const update = {}
  if (Object.keys(retrySet).length) update.$set = retrySet
  if (Object.keys(retryUnset).length) update.$unset = retryUnset
  if (newImages.length) update.$push = { images: { $each: newImages } }

  const filter = {
    _id: request._id,
    status: 'Open',
    $expr: {
      $lte: [
        { $add: [{ $size: { $ifNull: ['$images', []] } }, appendCount] },
        4,
      ],
    },
  }
  if (user.role !== 'Admin') filter.residentId = user._id
  if (retryImages.length) {
    filter.images = {
      $all: retryImages.map((image) => ({
        $elemMatch: {
          _id: image._id,
          status: image.status,
          startedAt: image.startedAt,
        },
      })),
    }
  }

  const updated = await MaintenanceRequest.findOneAndUpdate(filter, update, {
    new: true,
    runValidators: true,
    ...(arrayFilters.length ? { arrayFilters } : {}),
  })
  if (!updated) {
    const current = await MaintenanceRequest.findById(id)
    if (!current) return failure(404, 'Request not found')
    if (user.role !== 'Admin' && !isOwner(current, user)) {
      return failure(403, 'You do not have permission to upload images for this request')
    }
    if (current.status !== 'Open') {
      return failure(409, 'Images can only be uploaded while the request is Open')
    }
    const retryableCount = current.images.filter((image) => (
      image.status === 'Failed'
      || (image.status === 'Uploading' && image.startedAt <= staleUploadCutoff)
    )).length
    if (files.length > 4 - current.images.length + retryableCount) {
      return failure(400, 'A request can have no more than 4 images')
    }
    return failure(409, 'The request changed while images were being added; reload and retry')
  }

  return {
    request: await populateRequest(updated._id),
    imageUploads,
  }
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

  if (deleted) return { deleted: true, images: deleted.images }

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
    images: request.images,
  })
  if (transitionError) return transitionError

  const changedAt = new Date()
  const filter = { _id: id, status: request.status }
  if (targetStatus === 'In Progress') {
    filter.images = {
      $not: { $elemMatch: { status: { $ne: 'Uploaded' } } },
    }
  }
  const updated = await MaintenanceRequest.findOneAndUpdate(
    filter,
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