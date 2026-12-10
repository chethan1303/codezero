import {
  getAdminRoomRequests,
  getAdminStats,
  listAdminRooms,
} from '../services/adminService.js'
import {
  listAdminNotifications,
  markAdminNotificationRead,
  updateRequestReminderPolicy,
} from '../services/reminderService.js'
import { generateTrendSummary } from '../services/trendSummaryService.js'
import {
  validateAdminReminderPolicyInput,
  validateAdminRoomNumber,
  validateAdminRoomRequestsQuery,
  validateAdminRoomsQuery,
} from '../validators/adminValidators.js'

function sendValidationError(response, errors) {
  response.status(400).json({
    message: Object.values(errors)[0],
    errors,
  })
}

function sendResult(response, result) {
  if (result?.statusCode) {
    return response.status(result.statusCode).json({ message: result.message })
  }
  return response.json(result)
}

export async function getAdminDashboardStats(_request, response, next) {
  try {
    response.json(await getAdminStats())
  } catch (error) {
    next(error)
  }
}

export async function postAdminInsights(_request, response, next) {
  try {
    response.json(await generateTrendSummary())
  } catch (error) {
    next(error)
  }
}

export async function getAdminRooms(request, response, next) {
  const { values, errors } = validateAdminRoomsQuery(request.query)
  if (Object.keys(errors).length > 0) {
    sendValidationError(response, errors)
    return
  }

  try {
    response.json(await listAdminRooms(values))
  } catch (error) {
    next(error)
  }
}

export async function getAdminRoom(request, response, next) {
  const roomNumberResult = validateAdminRoomNumber(request.params.roomNumber)
  if (roomNumberResult.error) {
    response.status(400).json({ message: roomNumberResult.error })
    return
  }

  const { values, errors } = validateAdminRoomRequestsQuery(request.query)
  if (Object.keys(errors).length > 0) {
    sendValidationError(response, errors)
    return
  }

  try {
    const result = await getAdminRoomRequests({
      roomNumber: roomNumberResult.value,
      filters: values,
    })
    sendResult(response, result)
  } catch (error) {
    next(error)
  }
}

export async function patchAdminReminderPolicy(request, response, next) {
  const { values, errors } = validateAdminReminderPolicyInput(request.body)
  if (Object.keys(errors).length > 0) {
    sendValidationError(response, errors)
    return
  }

  try {
    const result = await updateRequestReminderPolicy({
      id: request.params.id,
      reminderAfterHours: values.reminderAfterHours,
    })
    sendResult(response, result)
  } catch (error) {
    next(error)
  }
}

export async function getAdminNotificationList(request, response, next) {
  try {
    response.json(await listAdminNotifications({ adminId: request.authUser._id }))
  } catch (error) {
    next(error)
  }
}

export async function patchAdminNotificationRead(request, response, next) {
  try {
    const result = await markAdminNotificationRead({
      id: request.params.id,
      adminId: request.authUser._id,
    })
    sendResult(response, result)
  } catch (error) {
    next(error)
  }
}