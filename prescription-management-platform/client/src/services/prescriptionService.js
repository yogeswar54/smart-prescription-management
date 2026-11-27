import apiClient from './api'

/**
 * Prescription Service — client API client for patient prescription uploads,
 * document retrieval, metadata queries, and secure file streaming.
 */
export const prescriptionService = {
  /**
   * Upload prescription image or PDF with progress reporting.
   * Sends multipart/form-data with authenticated cookies/token.
   */
  uploadPrescription: (formData, onUploadProgress) => {
    return apiClient.post('/patient/prescriptions', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onUploadProgress && progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total)
          onUploadProgress(percent)
        }
      },
    })
  },

  /**
   * Get all uploaded prescriptions for the logged-in patient.
   */
  getMyPrescriptions: (params) => {
    return apiClient.get('/patient/prescriptions', { params })
  },

  /**
   * Get a single prescription's metadata.
   */
  getPrescriptionById: (id) => {
    return apiClient.get(`/patient/prescriptions/${id}`)
  },

  /**
   * Securely retrieve the file as a Blob.
   * Never exposes public or permanent URLs.
   */
  getPrescriptionFileBlob: (id, download = false) => {
    return apiClient.get(`/patient/prescriptions/${id}/file`, {
      params: { download },
      responseType: 'blob',
    })
  },

  /**
   * Delete a prescription record and its stored file.
   */
  deletePrescription: (id) => {
    return apiClient.delete(`/patient/prescriptions/${id}`)
  },

  /**
   * Phase 5: Trigger AI and OCR extraction on a stored prescription.
   */
  analyzePrescription: (id) => {
    return apiClient.post(`/patient/prescriptions/${id}/analyze`)
  },

  /**
   * Phase 5: Get stored AI analysis and OCR results for a prescription.
   */
  getPrescriptionAnalysis: (id) => {
    return apiClient.get(`/patient/prescriptions/${id}/analysis`)
  },

  /**
   * Phase 6: Get prescription verification details and current review status.
   */
  getVerificationDetails: (id) => {
    return apiClient.get(`/patient/prescriptions/${id}/verification`)
  },

  /**
   * Phase 6: Update field-level review actions and patient corrections.
   */
  updateFieldVerification: (id, payload) => {
    return apiClient.patch(`/patient/prescriptions/${id}/verification/fields`, payload)
  },

  /**
   * Phase 6: Submit final patient verification review.
   */
  submitVerification: (id, payload) => {
    return apiClient.post(`/patient/prescriptions/${id}/verification/submit`, payload)
  },

  /**
   * Phase 6: Get verification progress metrics.
   */
  getVerificationStatus: (id) => {
    return apiClient.get(`/patient/prescriptions/${id}/verification/status`)
  },

  /**
   * Phase 6: Generate patient-friendly multilingual explanation.
   */
  generateExplanation: (id, language) => {
    return apiClient.post(`/patient/prescriptions/${id}/explanations`, { language })
  },

  /**
   * Phase 6: Retrieve stored explanation for a given language.
   */
  getExplanation: (id, language) => {
    return apiClient.get(`/patient/prescriptions/${id}/explanations`, {
      params: { language },
    })
  },
}
