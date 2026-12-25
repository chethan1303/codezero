import {
  requestCategories,
  requestPriorities,
  requestStatuses,
} from '../constants/maintenanceRequests.js'
import { normalizeRoomNumber, roomNumberPattern } from './roomNumber.js'

const createFields = new Set([
  'title',
  'description',
  'category',
  'priority',
  'roomNumber',
  'phoneNumber',
  'aiSuggestion',
  'aiAccepted',
])
const editableFields = new Set([
  'title',
  'description',
  'category',
  'priority',
  'roomNumber',
  'phoneNumber',
])
const queryFields = new Set([
  'status',
  'category',
  'priority',
  'search',
  'sort',
  'page',
  'limit',
])

function isRecord(input) {
  return input !== null && typeof input === 'object' && !Array.isArray(input)
}

function rejectUnknownFields(body, allowedFields, errors) {
  for (const field of Object.keys(body)) {
    if (!allowedFields.has(field)) {
      errors[field] = 'This field is not allowed'
    }
  }
}

function validateTitle(value, errors, required) {
  if (typeof value !== 'string') {
    if (required) errors.title = 'Title is required'
    return undefined
  }

  const title = value.trim()
  if (!title || title.length > 120) {
    errors.title = 'Title must be between 1 and 120 characters'
  }
  return title
}

function validateDescription(value, errors, required) {
  if (typeof value !== 'string') {
    if (required) errors.description = 'Description is required'
    return undefined
  }

  const description = value.trim()
  if (!description || description.length > 2000) {
    errors.description = 'Description must be between 1 and 2000 characters'
  }
  return description
}

function validateCategory(value, errors, required) {
  if (typeof value !== 'string') {
    if (required) errors.category = 'Category is required'
    return undefined
  }

  if (!requestCategories.includes(value)) {
    errors.category = `Category must be one of: ${requestCategories.join(', ')}`
  }
  return value
}

function validatePriority(value, errors, required) {
  if (typeof value !== 'string') {
    if (required) errors.priority = 'Priority is required'
    return undefined
  }

  if (!requestPriorities.includes(value)) {
    errors.priority = `Priority must be one of: ${requestPriorities.join(', ')}`
  }
  return value
}

function validateRoomNumber(value, errors, required) {
  if (typeof value !== 'string') {
    if (required) errors.roomNumber = 'Room number is required'
    return undefined
  }

  const roomNumber = normalizeRoomNumber(value)
  if (!roomNumberPattern.test(roomNumber)) {
    errors.roomNumber = 'Room number must use a block letter and a three-digit number, such as B-204'
  }
  return roomNumber
}

function validatePhoneNumber(value, errors) {
  if (typeof value !== 'string') {
    errors.phoneNumber = 'Phone number is required'
    return undefined
  }

  const phoneNumber = value.trim()
  if (!/^\+?[\d\s().-]+$/.test(phoneNumber)) {
    errors.phoneNumber = 'Phone number must contain only digits and common phone formatting'
    return undefined
  }

  const digits = phoneNumber.replace(/\D/g, '')
  if (digits.length < 7 || digits.length > 15) {
    errors.phoneNumber = 'Phone number must contain between 7 and 15 digits'
    return undefined
  }

  return `${phoneNumber.startsWith('+') ? '+' : ''}${digits}`
}

export function validateCreateRequestInput(input) {
  const errors = {}
  const body = isRecord(input) ? input : {}
  if (!isRecord(input)) errors.body = 'A JSON object is required'
  rejectUnknownFields(body, createFields, errors)

  const values = {
    title: validateTitle(body.title, errors, true),
    description: validateDescription(body.description, errors, true),
    category: validateCategory(body.category, errors, true),
    priority: validatePriority(body.priority, errors, true),
    roomNumber: validateRoomNumber(body.roomNumber, errors, true),
    phoneNumber: validatePhoneNumber(body.phoneNumber, errors),
  }

  if (body.aiSuggestion !== undefined) {
    if (typeof body.aiSuggestion !== 'string' || body.aiSuggestion.trim().length > 2000) {
      errors.aiSuggestion = 'AI suggestion must be a string no longer than 2000 characters'
    } else {
      values.aiSuggestion = body.aiSuggestion.trim()
    }
  }

  if (body.aiAccepted !== undefined) {
    if (typeof body.aiAccepted !== 'boolean') {
      errors.aiAccepted = 'AI accepted must be a boolean'
    } else {
      values.aiAccepted = body.aiAccepted
    }
  }

  return { values, errors }
}

export function validateUpdateRequestInput(input) {
  const errors = {}
  const body = isRecord(input) ? input : {}
  if (!isRecord(input)) errors.body = 'A JSON object is required'
  rejectUnknownFields(body, editableFields, errors)

  if (Object.keys(body).length === 0) {
    errors.body = 'At least one editable field is required'
  }

  const values = {}
  if (Object.hasOwn(body, 'title')) values.title = validateTitle(body.title, errors, true)
  if (Object.hasOwn(body, 'description')) values.description = validateDescription(body.description, errors, true)
  if (Object.hasOwn(body, 'category')) values.category = validateCategory(body.category, errors, true)
  if (Object.hasOwn(body, 'priority')) values.priority = validatePriority(body.priority, errors, true)
  if (Object.hasOwn(body, 'roomNumber')) values.roomNumber = validateRoomNumber(body.roomNumber, errors, true)
  if (Object.hasOwn(body, 'phoneNumber')) values.phoneNumber = validatePhoneNumber(body.phoneNumber, errors)

  return { values, errors }
}

export function validateStatusInput(input) {
  const errors = {}
  const body = isRecord(input) ? input : {}
  if (!isRecord(input)) errors.body = 'A JSON object is required'
  rejectUnknownFields(body, new Set(['status']), errors)

  if (!requestStatuses.includes(body.status)) {
    errors.status = `Status must be one of: ${requestStatuses.join(', ')}`
  }

  return { values: { status: body.status }, errors }
}

export function validateTriageInput(input) {
  const errors = {}
  const body = isRecord(input) ? input : {}
  if (!isRecord(input)) errors.body = 'A JSON object is required'
  rejectUnknownFields(body, new Set(['description']), errors)

  if (typeof body.description !== 'string' || body.description.trim().length < 20) {
    errors.description = 'Description must be at least 20 characters'
  } else if (body.description.trim().length > 2000) {
    errors.description = 'Description must be no longer than 2000 characters'
  }

  return {
    values: { description: typeof body.description === 'string' ? body.description.trim() : undefined },
    errors,
  }
}

export function validateRequestQuery(input) {
  const errors = {}
  const query = isRecord(input) ? input : {}
  rejectUnknownFields(query, queryFields, errors)
  const values = {
    status: query.status || undefined,
    category: query.category || undefined,
    priority: query.priority || undefined,
    search: query.search || '',
    sort: query.sort || 'date',
    page: 1,
    limit: 20,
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
  if (typeof values.search !== 'string' || values.search.length > 100) {
    errors.search = 'Search must be a string no longer than 100 characters'
  } else {
    values.search = values.search.trim()
  }
  if (!['date', 'priority'].includes(values.sort)) {
    errors.sort = 'Sort must be either date or priority'
  }

  for (const field of ['page', 'limit']) {
    if (query[field] === undefined || query[field] === '') continue
    const raw = query[field]
    if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) {
      errors[field] = `${field} must be a positive integer`
      continue
    }
    const parsed = Number(raw)
    if (!Number.isSafeInteger(parsed)) {
      errors[field] = `${field} must be a safe positive integer`
      continue
    }
    values[field] = parsed
  }

  if (values.limit > 100) {
    errors.limit = 'Limit cannot be greater than 100'
  }

  return { values, errors }
}