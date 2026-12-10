import {
  requestCategories,
  requestPriorities,
  requestStatuses,
} from '../constants/maintenanceRequests.js'
import { normalizeRoomNumber, roomNumberPattern } from './roomNumber.js'

const roomListQueryFields = new Set(['filter', 'search', 'sort'])
const roomRequestQueryFields = new Set(['status', 'category', 'priority'])
const reminderPolicyFields = new Set(['reminderAfterHours'])

function isRecord(input) {
  return input !== null && typeof input === 'object' && !Array.isArray(input)
}

function rejectUnknownFields(input, allowedFields, errors) {
  for (const field of Object.keys(input)) {
    if (!allowedFields.has(field)) errors[field] = 'This query parameter is not supported'
  }
}

export function validateAdminRoomsQuery(input) {
  const query = isRecord(input) ? input : {}
  const errors = {}
  rejectUnknownFields(query, roomListQueryFields, errors)

  const values = {
    filter: query.filter || 'active',
    search: query.search || '',
    sort: query.sort || 'urgent',
  }

  if (!['active', 'all'].includes(values.filter)) {
    errors.filter = 'Filter must be active or all'
  }
  if (typeof values.search !== 'string' || values.search.length > 100) {
    errors.search = 'Search must be a string no longer than 100 characters'
  } else {
    values.search = values.search.trim()
  }
  if (!['urgent', 'recent', 'total'].includes(values.sort)) {
    errors.sort = 'Sort must be urgent, recent, or total'
  }

  return { values, errors }
}

export function validateAdminRoomRequestsQuery(input) {
  const query = isRecord(input) ? input : {}
  const errors = {}
  rejectUnknownFields(query, roomRequestQueryFields, errors)

  const values = {
    status: query.status || undefined,
    category: query.category || undefined,
    priority: query.priority || undefined,
  }

  if (values.status && !requestStatuses.includes(values.status)) {
    errors.status = `Status must be one of: ${requestStatuses.join(', ')}`
  }
  if (values.category && !requestCategories.includes(values.category)) {
    errors.category = `Category must be one of: ${requestCategories.join(', ')}`
  }
  if (values.priority && !requestPriorities.includes(values.priority)) {
    errors.priority = `Priority must be one of: ${requestPriorities.join(', ')}`
  }

  return { values, errors }
}

export function validateAdminRoomNumber(input) {
  const roomNumber = normalizeRoomNumber(input)
  return roomNumberPattern.test(roomNumber) ? { value: roomNumber } : {
    error: 'Room number must use a block letter and a three-digit number, such as B-204',
  }
}

export function validateAdminReminderPolicyInput(input) {
  const body = isRecord(input) ? input : {}
  const errors = {}
  if (body !== input) errors.body = 'A JSON object is required'
  for (const field of Object.keys(body)) {
    if (!reminderPolicyFields.has(field)) errors[field] = 'This field is not allowed'
  }

  const reminderAfterHours = body.reminderAfterHours
  if (
    typeof reminderAfterHours !== 'number'
    || !Number.isInteger(reminderAfterHours)
    || reminderAfterHours < 0
    || reminderAfterHours > 8760
  ) {
    errors.reminderAfterHours = 'Reminder threshold must be a whole number from 0 to 8760 hours'
  }

  return {
    values: errors.reminderAfterHours ? {} : { reminderAfterHours },
    errors,
  }
}
