import { apiRequest } from '../../../shared/lib/apiClient.js'

export function registerResident(details) {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(details),
  })
}

export function loginResident(credentials) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  })
}

export function getCurrentUser() {
  return apiRequest('/api/auth/me')
}

export function logoutResident() {
  return apiRequest('/api/auth/logout', { method: 'POST' })
}