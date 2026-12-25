import { apiRequest } from '../../../shared/lib/apiClient.js'

function normalizeHistoryEntry(entry) {
  const changedBy = entry.changedBy
  return {
    status: entry.status,
    changedAt: entry.changedAt,
    changedBy: typeof changedBy === 'string'
      ? changedBy
      : changedBy?.name || changedBy?.email || 'Unknown user',
  }
}

export function normalizeMaintenanceRequest(request) {
  return {
    ...request,
    id: request._id || request.id,
    roomNo: request.roomNumber || request.roomNo,
    history: Array.isArray(request.history)
      ? request.history.map(normalizeHistoryEntry)
      : [],
  }
}

function serializeRequestValues(values) {
  const { roomNo, ...otherValues } = values
  return {
    ...otherValues,
    ...(roomNo !== undefined ? { roomNumber: roomNo } : {}),
  }
}

export async function listMaintenanceRequests(filters, { page = 1, limit = 20 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    sort: filters.sort || 'date',
  })

  if (filters.status) params.set('status', filters.status)
  if (filters.category) params.set('category', filters.category)
  if (filters.priority) params.set('priority', filters.priority)
  if (filters.query?.trim()) params.set('search', filters.query.trim())

  const result = await apiRequest(`/api/requests?${params.toString()}`)
  return {
    ...result,
    requests: result.requests.map(normalizeMaintenanceRequest),
  }
}

export async function getMaintenanceRequest(id) {
  const request = await apiRequest(`/api/requests/${encodeURIComponent(id)}`)
  return normalizeMaintenanceRequest(request)
}

export async function createMaintenanceRequest(values) {
  const { images = [], ...requestValues } = values
  const request = await apiRequest('/api/requests', {
    method: 'POST',
    body: JSON.stringify(serializeRequestValues(requestValues)),
  })
  if (images.length > 0) {
    return uploadMaintenanceRequestImages(request._id || request.id, images)
  }
  return normalizeMaintenanceRequest(request)
}

async function uploadMaintenanceRequestImages(id, images) {
  const body = new FormData()
  images.forEach((image) => body.append('images', image))
  const request = await apiRequest(`/api/requests/${encodeURIComponent(id)}/images`, {
    method: 'POST',
    body,
  })
  return normalizeMaintenanceRequest(request)
}

export function triageMaintenanceRequest(description) {
  return apiRequest('/api/requests/triage', {
    method: 'POST',
    body: JSON.stringify({ description }),
  })
}

export async function updateMaintenanceRequest(id, values) {
  const { images = [], ...requestValues } = values
  const request = await apiRequest(`/api/requests/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(serializeRequestValues(requestValues)),
  })
  if (images.length > 0) {
    return uploadMaintenanceRequestImages(id, images)
  }
  return normalizeMaintenanceRequest(request)
}

export function deleteMaintenanceRequest(id) {
  return apiRequest(`/api/requests/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export async function updateMaintenanceRequestStatus(id, status) {
  const request = await apiRequest(`/api/requests/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
  return normalizeMaintenanceRequest(request)
}

export function listMaintenanceRequestComments(id) {
  return apiRequest(`/api/requests/${encodeURIComponent(id)}/comments`)
}

export function createMaintenanceRequestComment(id, content) {
  return apiRequest(`/api/requests/${encodeURIComponent(id)}/comments`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  })
}

export function sendMaintenanceRequestReminder(id) {
  return apiRequest(`/api/requests/${encodeURIComponent(id)}/reminders`, {
    method: 'POST',
  })
}