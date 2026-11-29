import apiClient from './api'

/**
 * Phase 7 — Medication Schedule & Reminder API Service
 */
export const medicationService = {
  /**
   * Generate draft schedules from a verified prescription.
   */
  generateSchedules: (prescriptionId, startDate, timezone) => {
    return apiClient.post(
      `/patient/prescriptions/${prescriptionId}/medication-schedules/generate`,
      { startDate, timezone }
    )
  },

  /**
   * Get all medication schedules for the logged-in patient.
   */
  getMySchedules: (params) => {
    return apiClient.get('/patient/medication-schedules', { params })
  },

  /**
   * Get a single schedule by ID.
   */
  getScheduleById: (id) => {
    return apiClient.get(`/patient/medication-schedules/${id}`)
  },

  /**
   * Update schedule (reminder times, timezone, dates).
   */
  updateSchedule: (id, data) => {
    return apiClient.patch(`/patient/medication-schedules/${id}`, data)
  },

  /**
   * Confirm and activate a schedule.
   */
  confirmSchedule: (id) => {
    return apiClient.post(`/patient/medication-schedules/${id}/confirm`)
  },

  /**
   * Pause an active schedule.
   */
  pauseSchedule: (id) => {
    return apiClient.post(`/patient/medication-schedules/${id}/pause`)
  },

  /**
   * Resume a paused schedule.
   */
  resumeSchedule: (id) => {
    return apiClient.post(`/patient/medication-schedules/${id}/resume`)
  },

  /**
   * Cancel a schedule.
   */
  cancelSchedule: (id) => {
    return apiClient.post(`/patient/medication-schedules/${id}/cancel`)
  },

  /**
   * Get medication reminders for today, a specific date, or a date range (YYYY-MM-DD).
   */
  getTodaysReminders: (timezone, extraParams = {}) => {
    return apiClient.get('/patient/medication-reminders/today', {
      params: { timezone, ...extraParams },
    })
  },

  /**
   * Get in-app notifications.
   */
  getNotifications: (params) => {
    return apiClient.get('/patient/notifications', { params })
  },

  /**
   * Mark a notification as read.
   */
  markNotificationRead: (id) => {
    return apiClient.patch(`/patient/notifications/${id}/read`)
  },
}
