import apiClient from './api'

/**
 * Phase 8 — Medication Adherence API Service
 */
export const adherenceService = {
  getAdherenceList: (params) => {
    return apiClient.get('/patient/medication-adherence', { params })
  },

  getAdherenceSummary: (params) => {
    return apiClient.get('/patient/medication-adherence/summary', { params })
  },

  getAdherenceHistory: (params) => {
    return apiClient.get('/patient/medication-adherence/history', { params })
  },

  getAdherenceById: (id) => {
    return apiClient.get(`/patient/medication-adherence/${id}`)
  },

  markTaken: (reminderId) => {
    return apiClient.post(`/patient/medication-reminders/${reminderId}/mark-taken`)
  },

  markSkipped: (reminderId, skippedReason = '') => {
    return apiClient.post(`/patient/medication-reminders/${reminderId}/mark-skipped`, {
      skippedReason,
    })
  },
}
