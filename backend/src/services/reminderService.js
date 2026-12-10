import { AdminNotification } from '../models/AdminNotification.js'
import { MaintenanceRequest } from '../models/MaintenanceRequest.js'
import { User } from '../models/User.js'

const objectIdPattern = /^[a-f\d]{24}$/i
const adminActionableStatuses = ['Open', 'In Progress']
const defaultReminderAfterHours = 24

function failure(statusCode, message) {
  return { statusCode, message }
}

export function getCurrentStatusSince(request) {
  const latestEntry = request.history.at(-1)
  return latestEntry?.status === request.status
    ? new Date(latestEntry.changedAt)
    : new Date(request.createdAt)
}

function getReminderKey(requestId, status, statusSince) {
  return `${String(requestId)}:${status}:${new Date(statusSince).toISOString()}`
}

export async function getRemindedStageKeys(requests) {
  if (!requests.length) return new Set()
  const notifications = await AdminNotification.find({
    $or: requests.map((request) => ({
      requestId: request._id || request.id,
      status: request.status,
      statusSince: request.statusSince,
    })),
  }).select('requestId status statusSince').lean()

  return new Set(notifications.map((notification) => (
    getReminderKey(notification.requestId, notification.status, notification.statusSince)
  )))
}

export function getReminderEligibility({
  status,
  reminderAfterHours,
  statusSince,
  now = new Date(),
}) {
  if (!adminActionableStatuses.includes(status)) {
    return { eligible: false, error: 'Only open or in-progress requests can remind an admin' }
  }
  if (reminderAfterHours === 0) {
    return { eligible: false, error: 'Admin reminders are disabled for this request' }
  }

  const eligibleAt = new Date(
    new Date(statusSince).getTime() + reminderAfterHours * 60 * 60 * 1000,
  )
  if (now < eligibleAt) {
    return {
      eligible: false,
      eligibleAt,
      error: 'This request has not been in its current stage long enough to remind the admin',
    }
  }

  return { eligible: true, eligibleAt }
}

export async function createRequestReminder({ id, user, now = new Date() }) {
  if (typeof id !== 'string' || !objectIdPattern.test(id)) {
    return failure(400, 'Request ID must be a valid 24-character hexadecimal ObjectId')
  }

  const request = await MaintenanceRequest.findById(id).populate('residentId', 'name')
  if (!request) return failure(404, 'Request not found')
  if (
    user.role !== 'Resident'
    || !request.residentId
    || !request.residentId.equals(user._id)
  ) {
    return failure(403, 'Only the resident who owns this request can remind the admin')
  }

  const reminderAfterHours = request.reminderAfterHours ?? defaultReminderAfterHours
  const statusSince = getCurrentStatusSince(request)
  const eligibility = getReminderEligibility({
    status: request.status,
    reminderAfterHours,
    statusSince,
    now,
  })
  if (!eligibility.eligible) {
    return failure(409, eligibility.error)
  }

  if (!await User.exists({ role: 'Admin' })) {
    return failure(503, 'No admin account is available to receive reminders')
  }

  try {
    const notification = await AdminNotification.create({
      requestId: request._id,
      residentId: user._id,
      requestTitle: request.title,
      roomNumber: request.roomNumber,
      status: request.status,
      statusSince,
      reminderAfterHours,
    })
    return { remindedAt: notification.createdAt }
  } catch (error) {
    if (error?.code === 11000) {
      return failure(409, 'An admin has already been reminded during this stage')
    }
    throw error
  }
}

export async function updateRequestReminderPolicy({ id, reminderAfterHours }) {
  if (typeof id !== 'string' || !objectIdPattern.test(id)) {
    return failure(400, 'Request ID must be a valid 24-character hexadecimal ObjectId')
  }

  const request = await MaintenanceRequest.findByIdAndUpdate(
    id,
    { $set: { reminderAfterHours } },
    { new: true, runValidators: true },
  ).select('_id reminderAfterHours')

  if (!request) return failure(404, 'Request not found')
  return {
    requestId: request._id,
    reminderAfterHours: request.reminderAfterHours,
  }
}

function serializeNotification(notification, adminId) {
  const isRead = notification.readBy.some((userId) => String(userId) === String(adminId))
  return {
    id: notification._id,
    requestId: notification.requestId,
    residentId: notification.residentId,
    requestTitle: notification.requestTitle,
    roomNumber: notification.roomNumber,
    status: notification.status,
    statusSince: notification.statusSince,
    reminderAfterHours: notification.reminderAfterHours,
    createdAt: notification.createdAt,
    unread: !isRead,
  }
}

export async function listAdminNotifications({ adminId }) {
  const [notifications, unreadCount] = await Promise.all([
    AdminNotification.find().sort({ createdAt: -1 }).limit(50).lean(),
    AdminNotification.countDocuments({ readBy: { $ne: adminId } }),
  ])
  return {
    notifications: notifications.map((notification) => (
      serializeNotification(notification, adminId)
    )),
    unreadCount,
  }
}

export async function markAdminNotificationRead({ id, adminId }) {
  if (typeof id !== 'string' || !objectIdPattern.test(id)) {
    return failure(400, 'Notification ID must be a valid 24-character hexadecimal ObjectId')
  }

  const notification = await AdminNotification.findByIdAndUpdate(
    id,
    { $addToSet: { readBy: adminId } },
    { new: true },
  ).lean()
  if (!notification) return failure(404, 'Notification not found')

  return { id: notification._id, read: true }
}
