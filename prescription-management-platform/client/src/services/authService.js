import apiClient from './api'

/**
 * Authentication service — wraps all /auth API calls.
 * Controllers use this; components never call apiClient directly.
 */

export const authService = {
  registerPatient: (data) => apiClient.post('/auth/register/patient', data),

  registerPharmacy: (data) => apiClient.post('/auth/register/pharmacy', data),

  login: (email, password) => apiClient.post('/auth/login', { email, password }),

  logout: () => apiClient.post('/auth/logout'),

  refresh: () => apiClient.post('/auth/refresh'),

  getMe: () => apiClient.get('/auth/me'),

  changePassword: (data) => apiClient.post('/auth/change-password', data),
}
