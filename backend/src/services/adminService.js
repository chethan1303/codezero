import { MaintenanceRequest } from '../models/MaintenanceRequest.js'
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
