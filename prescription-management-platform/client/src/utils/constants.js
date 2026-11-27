// Application-wide constants
// Import these instead of repeating magic strings throughout the codebase.

export const APP_NAME = 'MediScript AI'
export const APP_VERSION = '0.1.0'
export const APP_PHASE = 'Phase 1 — Foundation'

// User role identifiers
export const USER_ROLES = {
  PATIENT: 'patient',
  PHARMACY: 'pharmacy',
  ADMIN: 'admin',
}

// API endpoint paths (relative to the base URL in api.js)
export const API_ENDPOINTS = {
  HEALTH: '/health',
  AI_HEALTH: '/ai/health',
}
