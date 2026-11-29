import apiClient from './api'

/**
 * Phase 8 — Guardian Management & Notification History API Service
 */
export const guardianService = {
  getGuardian: () => {
    return apiClient.get('/patient/guardian')
  },

  createGuardian: (payload) => {
    return apiClient.post('/patient/guardian', payload)
  },

  updateGuardian: (payload) => {
    return apiClient.patch('/patient/guardian', payload)
  },

  updateConsent: (consentGiven, notificationEnabled) => {
    return apiClient.patch('/patient/guardian/consent', {
      consentGiven,
      notificationEnabled,
    })
  },

  removeGuardian: () => {
    return apiClient.delete('/patient/guardian')
  },

  getGuardianNotifications: (params) => {
    return apiClient.get('/patient/guardian-notifications', { params })
  },
}
