import { apiRequest } from '../../../shared/lib/apiClient.js'

export function getAdminStats() {
  return apiRequest('/api/admin/stats')
}

export function getAdminRooms({ filter = 'active', search = '', sort = 'urgent' } = {}) {
  const query = new URLSearchParams({ filter, sort })
  if (search.trim()) query.set('search', search.trim())
  return apiRequest(`/api/admin/rooms?${query.toString()}`)
}

export function getAdminRoomRequests(roomNumber, filters = {}) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value) query.set(key, value)
  }
  const queryString = query.toString()
  const path = `/api/admin/rooms/${encodeURIComponent(roomNumber)}/requests`
  return apiRequest(queryString ? `${path}?${queryString}` : path)
}

export function getAdminRoomResidents(roomNumber) {
  const path = `/api/admin/rooms/${encodeURIComponent(roomNumber)}/residents`
  return apiRequest(path)
}

export function getAdminResidenceMembers(residenceCode) {
  const path = `/api/admin/residences/${encodeURIComponent(residenceCode)}/members`
  return apiRequest(path)
}

export function getAdminInsights() {
  return apiRequest('/api/admin/insights', { method: 'POST' })
}

export function updateRequestReminderThreshold(requestId, reminderAfterHours) {
  return apiRequest(
    `/api/admin/requests/${encodeURIComponent(requestId)}/reminder-threshold`,
    {
      method: 'PATCH',
      body: JSON.stringify({ reminderAfterHours }),
    },
  )
}

export function listAdminNotifications() {
  return apiRequest('/api/admin/notifications')
}

export function markAdminNotificationRead(notificationId) {
  return apiRequest(
    `/api/admin/notifications/${encodeURIComponent(notificationId)}/read`,
    { method: 'PATCH' },
  )
}