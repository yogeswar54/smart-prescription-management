import apiClient from './api.js'

/**
 * Calls the backend health endpoint.
 * Returns the JSON response data on success, or throws on failure.
 * Used by the LandingPage to show backend connection status.
 */
export async function checkBackendHealth() {
  const response = await apiClient.get('/health')
  return response.data
}

export async function checkAiServiceHealth() {
  const response = await apiClient.get('/ai/health')
  return response.data
}
