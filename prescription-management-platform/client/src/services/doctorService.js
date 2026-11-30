import apiClient from './api'

/**
 * Phase 10 — Doctor, Consultation & Admin Doctor Management API Service
 */
export const doctorService = {
  // Doctor portal endpoints
  getDashboard: () => apiClient.get('/doctor/dashboard'),
  getProfile: () => apiClient.get('/doctor/profile'),
  updateProfile: (data) => apiClient.patch('/doctor/profile', data),
  getAvailability: () => apiClient.get('/doctor/availability'),
  updateAvailability: (data) => apiClient.put('/doctor/availability', data),
  getConsultations: (params) => apiClient.get('/doctor/consultations', { params }),
  getConsultationById: (id) => apiClient.get(`/doctor/consultations/${id}`),
  getConsultationDocumentBlob: (consultationId, docId) =>
    apiClient.get(`/doctor/consultations/${consultationId}/documents/${docId}`, {
      responseType: 'blob',
    }),
  updateConsultationStatus: (id, status, rejectionReason = '') =>
    apiClient.patch(`/doctor/consultations/${id}/status`, { status, rejectionReason }),
  addConsultationNote: (id, noteText) =>
    apiClient.post(`/doctor/consultations/${id}/notes`, { noteText }),
  getMyPatients: () => apiClient.get('/doctor/patients'),
  createPrescription: (formDataOrPayload, isMultipart = false) =>
    apiClient.post(
      '/doctor/prescriptions',
      formDataOrPayload,
      isMultipart ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined
    ),
  getMyPrescriptions: () => apiClient.get('/doctor/prescriptions'),
  getNotifications: () => apiClient.get('/doctor/notifications'),

  // Patient discovery & consultation endpoints
  findDoctors: (params) => apiClient.get('/patient/doctors', { params }),
  getDoctorDetailsForPatient: (id) => apiClient.get(`/patient/doctors/${id}`),
  createConsultationRequest: (formData) =>
    apiClient.post('/patient/consultations', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  getPatientConsultations: () => apiClient.get('/patient/consultations'),
  cancelPatientConsultation: (id) => apiClient.patch(`/patient/consultations/${id}/cancel`),

  // Admin doctor verification endpoints
  adminListDoctors: (params) => apiClient.get('/admin/doctors', { params }),
  adminGetDoctorById: (id) => apiClient.get(`/admin/doctors/${id}`),
  adminGetDoctorDocumentBlob: (doctorId, docId) =>
    apiClient.get(`/admin/doctors/${doctorId}/documents/${docId}`, {
      responseType: 'blob',
    }),
  adminApproveDoctor: (id) => apiClient.patch(`/admin/doctors/${id}/approve`),
  adminRejectDoctor: (id, reason) => apiClient.patch(`/admin/doctors/${id}/reject`, { reason }),
  adminSuspendDoctor: (id, reason) => apiClient.patch(`/admin/doctors/${id}/suspend`, { reason }),
}
