import bcrypt from 'bcryptjs'
import { MaintenanceRequest } from '../models/MaintenanceRequest.js'
import { AdminNotification } from '../models/AdminNotification.js'
import { Comment } from '../models/Comment.js'
import { User } from '../models/User.js'
import { validateRegistrationInput } from '../validators/authValidators.js'
import {
  requestCategories,
  requestStatuses,
} from '../constants/maintenanceRequests.js'
import {
  getCurrentStatusSince,
  getRemindedStageKeys,
} from './reminderService.js'

const activeStatuses = ['Open', 'In Progress']
const roomPriorityOrder = {
  urgent: { activeHighPriorityCount: -1, activeRequestCount: -1, lastReportedAt: -1, _id: 1 },
  recent: { lastReportedAt: -1, _id: 1 },
  total: { totalCount: -1, lastReportedAt: -1, _id: 1 },
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function emptyStatusCounts() {
  return Object.fromEntries(requestStatuses.map((status) => [status, 0]))
}

function buildRoomStatsStages() {
  return [
    {
      $group: {
        _id: '$roomNumber',
        totalCount: { $sum: 1 },
        countsByStatus: {
          $push: '$status',
        },
        activeRequestCount: {
          $sum: { $cond: [{ $in: ['$status', activeStatuses] }, 1, 0] },
        },
        activeHighPriorityCount: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $in: ['$status', activeStatuses] },
                  { $eq: ['$priority', 'High'] },
                ],
              },
              1,
              0,
            ],
          },
        },
        lastReportedAt: { $max: '$createdAt' },
      },
    },
    {
      $addFields: {
        countsByStatus: {
          $arrayToObject: {
            $map: {
              input: requestStatuses,
              as: 'status',
              in: {
                k: '$$status',
                v: {
                  $size: {
                    $filter: {
                      input: '$countsByStatus',
                      as: 'requestStatus',
                      cond: { $eq: ['$$requestStatus', '$$status'] },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  ]
}

export async function getAdminStats() {
  const [total, byStatusRows, byCategoryRows, activeHighPriorityCount] = await Promise.all([
    MaintenanceRequest.countDocuments(),
    MaintenanceRequest.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    MaintenanceRequest.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
    MaintenanceRequest.countDocuments({
      status: { $in: activeStatuses },
      priority: 'High',
    }),
  ])

  const byStatus = emptyStatusCounts()
  const byCategory = Object.fromEntries(requestCategories.map((category) => [category, 0]))

  for (const { _id, count } of byStatusRows) byStatus[_id] = count
  for (const { _id, count } of byCategoryRows) byCategory[_id] = count

  return { total, byStatus, byCategory, activeHighPriorityCount }
}

export async function createBulkResidentAccounts(inputResidents) {
  const results = inputResidents.map((input, index) => {
    const { values, errors } = validateRegistrationInput(input)
    return {
      index,
      values,
      result: Object.keys(errors).length > 0
        ? { index, status: 'failed', errors }
        : null,
    }
  })

  const emailsInBatch = new Set()
  const eligible = []
  for (const entry of results) {
    if (entry.result) continue
    if (emailsInBatch.has(entry.values.email)) {
      entry.result = {
        index: entry.index,
        status: 'failed',
        errors: { email: 'Email is duplicated in this request' },
      }
      continue
    }
    emailsInBatch.add(entry.values.email)
    eligible.push(entry)
  }

  const existingUsers = eligible.length
    ? await User.find({ email: { $in: eligible.map(({ values }) => values.email) } })
      .select('email')
      .lean()
    : []
  const existingEmails = new Set(existingUsers.map(({ email }) => email))

  for (const entry of eligible) {
    const { index, values } = entry
    if (existingEmails.has(values.email)) {
      entry.result = {
        index,
        status: 'failed',
        errors: { email: 'An account with this email already exists' },
      }
      continue
    }

    try {
      const passwordHash = await bcrypt.hash(values.password, 12)
      const user = await User.create({
        name: values.name,
        email: values.email,
        residenceCode: values.residenceCode,
        roomNo: values.roomNo,
        passwordHash,
        role: 'Resident',
      })
      entry.result = {
        index,
        status: 'created',
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          residenceCode: user.residenceCode,
          roomNo: user.roomNo,
          role: user.role,
        },
      }
    } catch (error) {
      if (error?.code !== 11000) throw error
      entry.result = {
        index,
        status: 'failed',
        errors: { email: 'An account with this email already exists' },
      }
    }
  }

  const profileResults = results.map(({ result }) => result)
  const createdCount = profileResults.filter(({ status }) => status === 'created').length
  return {
    createdCount,
    failedCount: profileResults.length - createdCount,
    results: profileResults,
  }
}

export async function cleanupResidentTestData() {
  const residents = await User.find({ role: 'Resident' }).select('_id').lean()
  const residentIds = residents.map(({ _id }) => _id)
  const requests = residentIds.length
    ? await MaintenanceRequest.find({ residentId: { $in: residentIds } }).select('_id').lean()
    : []
  const requestIds = requests.map(({ _id }) => _id)

  const [comments, notifications] = residentIds.length
    ? await Promise.all([
        Comment.deleteMany({
          $or: [
            ...(requestIds.length ? [{ requestId: { $in: requestIds } }] : []),
            { authorId: { $in: residentIds } },
          ],
        }),
        AdminNotification.deleteMany({
          $or: [
            ...(requestIds.length ? [{ requestId: { $in: requestIds } }] : []),
            { residentId: { $in: residentIds } },
          ],
        }),
      ])
    : [{ deletedCount: 0 }, { deletedCount: 0 }]

  if (residentIds.length) {
    await AdminNotification.updateMany(
      { readBy: { $in: residentIds } },
      { $pull: { readBy: { $in: residentIds } } },
    )
  }

  const [maintenanceRequests, users] = await Promise.all([
    requestIds.length
      ? MaintenanceRequest.deleteMany({ _id: { $in: requestIds } })
      : { deletedCount: 0 },
    User.deleteMany({ role: 'Resident' }),
  ])

  return {
    deletedResidents: users.deletedCount,
    deletedRequests: maintenanceRequests.deletedCount,
    deletedComments: comments.deletedCount,
    deletedNotifications: notifications.deletedCount,
  }
}

export async function listAdminRoomResidents(roomNumber) {
  const residents = await User.find({ roomNo: roomNumber, role: 'Resident' })
    .select('name email roomNo')
    .sort({ name: 1, _id: 1 })
    .lean()

  return {
    roomNumber,
    residents: residents.map(({ _id, name, email, roomNo }) => ({
      id: String(_id),
      name,
      email,
      roomNo,
    })),
  }
}

export async function listAdminResidenceMembers(residenceCode) {
  const users = await User.find({ residenceCode })
    .select('name email role roomNo residenceCode')
    .sort({ role: 1, name: 1, _id: 1 })
    .lean()
  const members = users.map(({ _id, name, email, role, roomNo }) => ({
    id: String(_id),
    name,
    email,
    role,
    ...(role === 'Resident' ? { roomNo } : {}),
  }))

  return {
    residenceCode,
    residents: members.filter(({ role }) => role === 'Resident'),
    admins: members.filter(({ role }) => role === 'Admin'),
  }
}

export async function listAdminRooms({ filter, search, sort }) {
  const pipeline = []
  if (search) {
    pipeline.push({
      $match: { roomNumber: { $regex: escapeRegex(search), $options: 'i' } },
    })
  }
  pipeline.push(...buildRoomStatsStages())
  if (filter === 'active') {
    pipeline.push({ $match: { activeRequestCount: { $gt: 0 } } })
  }
  pipeline.push(
    { $sort: roomPriorityOrder[sort] },
    {
      $project: {
        _id: 0,
        roomNumber: '$_id',
        totalCount: 1,
        countsByStatus: 1,
        activeRequestCount: 1,
        activeHighPriorityCount: 1,
        lastReportedAt: 1,
      },
    },
  )

  const rooms = await MaintenanceRequest.aggregate(pipeline)
  return { rooms }
}

export async function getAdminRoomRequests({ roomNumber, filters }) {
  const allRoomRequests = await MaintenanceRequest.exists({ roomNumber })
  if (!allRoomRequests) return { statusCode: 404, message: 'Room not found' }

  const roomQuery = { roomNumber }
  const query = { ...roomQuery }
  if (filters.status) query.status = filters.status
  if (filters.category) query.category = filters.category
  if (filters.priority) query.priority = filters.priority

  const [
    requests,
    countByStatus,
    activeHighPriorityCount,
    lastReported,
    totalCount,
  ] = await Promise.all([
    MaintenanceRequest.find(query)
      .sort({ createdAt: -1 })
      .populate('residentId', 'name email roomNo'),
    MaintenanceRequest.aggregate([
      { $match: roomQuery },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    MaintenanceRequest.countDocuments({
      ...roomQuery,
      status: { $in: activeStatuses },
      priority: 'High',
    }),
    MaintenanceRequest.findOne(roomQuery).sort({ createdAt: -1 }).select('createdAt'),
    MaintenanceRequest.countDocuments(roomQuery),
  ])

  const countsByStatus = emptyStatusCounts()
  for (const { _id, count } of countByStatus) countsByStatus[_id] = count
  const roomRequests = requests.map((request) => ({
    ...request.toObject(),
    statusSince: getCurrentStatusSince(request),
  }))
  const remindedStages = await getRemindedStageKeys(roomRequests)

  return {
    roomNumber,
    summary: {
      totalCount,
      countsByStatus,
      activeHighPriorityCount,
      lastReportedAt: lastReported?.createdAt ?? null,
    },
    requests: roomRequests.map((request) => ({
      id: request._id,
      title: request.title,
      description: request.description,
      category: request.category,
      priority: request.priority,
      roomNumber: request.roomNumber,
      phoneNumber: request.phoneNumber,
      images: request.images,
      status: request.status,
      statusSince: request.statusSince,
      reminderAfterHours: request.reminderAfterHours ?? 24,
      reminderSent: remindedStages.has(
        `${String(request._id)}:${request.status}:${new Date(request.statusSince).toISOString()}`,
      ),
      aiSuggestion: request.aiSuggestion,
      aiAccepted: request.aiAccepted,
      createdAt: request.createdAt,
      updatedAt: request.updatedAt,
      resident: request.residentId
        ? {
            id: request.residentId._id,
            name: request.residentId.name,
            email: request.residentId.email,
            roomNo: request.residentId.roomNo,
          }
        : null,
    })),
  }
}
