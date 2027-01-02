const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'
const ACCESS_TOKEN_STORAGE_KEY = 'karyasetu_access_token'
let unauthorizedHandler = null

function formatErrorDetail(detail) {
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail.map((item) => {
      if (typeof item === 'string') return item
      if (!item || typeof item !== 'object') return String(item)
      const message = typeof item.msg === 'string' ? item.msg : ''
      const location = Array.isArray(item.loc)
        ? item.loc.filter((part) => part !== 'body').join('.')
        : ''
      if (message) return location ? `${location}: ${message}` : message
      return JSON.stringify(item)
    }).join('; ')
  }
  if (detail && typeof detail === 'object') {
    return typeof detail.msg === 'string' ? detail.msg : JSON.stringify(detail)
  }
  return ''
}

function readStoredToken() {
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY) || null
  } catch {
    return null
  }
}

function writeStoredToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, token)
    } else {
      window.localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
}

let accessToken = readStoredToken()

async function apiRequest(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...(options.headers || {}),
  }
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  })

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    if (
      response.status === 401
      && accessToken
      && !path.startsWith('/api/auth/login')
      && !path.startsWith('/api/auth/logout')
    ) {
      setApiAccessToken(null)
      unauthorizedHandler?.()
    }
    throw new Error(
      formatErrorDetail(data?.detail) || 'The server could not complete your request.',
    )
  }
  return data
}

export function getApiAccessToken() {
  return accessToken
}

export function setApiAccessToken(token) {
  accessToken = token || null
  writeStoredToken(accessToken)
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler || null
}

export function getCurrentUserSession() {
  return apiRequest('/api/auth/me')
}

export function logoutProfile() {
  return apiRequest('/api/auth/logout', { method: 'POST' })
}

export function registerProfile(role, registration) {
  return apiRequest(`/api/auth/register/${role}`, {
    method: 'POST',
    body: JSON.stringify(registration),
  })
}

export function verifyRegistration(registrationSessionId, code) {
  return apiRequest('/api/auth/register/verify', {
    method: 'POST',
    body: JSON.stringify({
      registration_session_id: registrationSessionId,
      code,
    }),
  })
}

export function resendRegistrationCode(registrationSessionId) {
  return apiRequest('/api/auth/register/resend', {
    method: 'POST',
    body: JSON.stringify({ registration_session_id: registrationSessionId }),
  })
}

export function loginProfile(identifier, password) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  })
}

export function requestPasswordReset(email) {
  return apiRequest('/api/auth/password/forgot', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export function resetPassword(email, code, password) {
  return apiRequest('/api/auth/password/reset', {
    method: 'POST',
    body: JSON.stringify({ email, code, password }),
  })
}

export function getPincodeOptions(pincode) {
  return apiRequest(`/api/helpers/pincodes/${pincode}`)
}

export function saveHelperProfile(token, profile) {
  const authToken = token || accessToken
  return apiRequest('/api/helpers/profile', {
    method: 'PUT',
    headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
    body: JSON.stringify(profile),
  })
}

export function getProfileLocation() {
  return apiRequest('/api/profile/location')
}

export function saveProfileLocation(location) {
  return apiRequest('/api/profile/location', {
    method: 'PUT',
    body: JSON.stringify(location),
  })
}

export function updateHelperAvailability(isAvailable) {
  return apiRequest('/api/helper/availability', {
    method: 'PUT',
    body: JSON.stringify({ is_available: isAvailable }),
  })
}

export function searchLocationAddresses(query) {
  return apiRequest(`/api/location/search?q=${encodeURIComponent(query)}`)
}

export function reverseGeocodeLocation(latitude, longitude) {
  const query = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
  })
  return apiRequest(`/api/location/reverse?${query}`)
}

export function createTask(task) {
  return apiRequest('/api/tasks', {
    method: 'POST',
    body: JSON.stringify(task),
  })
}

export function getNearbyTasks() {
  return apiRequest('/api/tasks/nearby')
}

export function getMyTasks() {
  return apiRequest('/api/tasks/mine')
}

export function getTaskDetails(taskId) {
  return apiRequest(`/api/tasks/${encodeURIComponent(taskId)}`)
}

export function acceptTask(taskId) {
  return apiRequest(`/api/tasks/${encodeURIComponent(taskId)}/accept`, {
    method: 'POST',
  })
}

export function cancelTask(taskId) {
  return apiRequest(`/api/tasks/${encodeURIComponent(taskId)}/cancel`, {
    method: 'POST',
  })
}

export function generateTaskOtp(taskId, phase) {
  const endpoint = phase === 'start' ? 'start-otp' : 'completion-otp'
  return apiRequest(`/api/tasks/${encodeURIComponent(taskId)}/${endpoint}`, {
    method: 'POST',
  })
}

export function startTask(taskId, otp) {
  return apiRequest(`/api/tasks/${encodeURIComponent(taskId)}/start`, {
    method: 'POST',
    body: JSON.stringify({ otp }),
  })
}

export function completeTask(taskId, otp) {
  return apiRequest(`/api/tasks/${encodeURIComponent(taskId)}/complete`, {
    method: 'POST',
    body: JSON.stringify({ otp }),
  })
}

export function getNotifications() {
  return apiRequest('/api/notifications')
}

export function markNotificationRead(notificationId) {
  return apiRequest(
    `/api/notifications/${encodeURIComponent(notificationId)}/read`,
    { method: 'PATCH' },
  )
}