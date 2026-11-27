import apiClient from './api'

/**
 * Dashboard Service — encapsulates read-only dashboard overview and admin metrics.
 * Gracefully handled: returns API response or throws for error boundary.
 */
export const dashboardService = {
  // Patient dashboard stats and recent prescriptions
  getPatientDashboard: () => apiClient.get('/patient/dashboard'),

  // Pharmacy operational overview
  getPharmacyDashboard: () => apiClient.get('/pharmacy/dashboard'),

  // Admin platform metrics and pending approvals
  getAdminDashboard: () => apiClient.get('/admin/dashboard'),

  // Admin pharmacy management
  getPharmacies: () => apiClient.get('/admin/pharmacies'),
  approvePharmacy: (id) => apiClient.patch(`/admin/pharmacies/${id}/approve`),
  suspendPharmacy: (id) => apiClient.patch(`/admin/pharmacies/${id}/suspend`),
}
