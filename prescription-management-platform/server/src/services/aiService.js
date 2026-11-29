const axios = require('axios');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000';
const AI_SERVICE_TIMEOUT = 5000; // 5 seconds for health check
const AI_ANALYSIS_TIMEOUT = 45000; // 45 seconds for OCR and model extraction

/**
 * Checks whether the Python FastAPI AI service is reachable and healthy.
 * Returns an object with the AI service status.
 * Does NOT throw — returns an error status so the backend keeps running even if AI is down.
 */
async function checkAiServiceHealth() {
  try {
    const response = await axios.get(`${AI_SERVICE_URL}/health`, {
      timeout: AI_SERVICE_TIMEOUT,
    });
    return {
      reachable: true,
      status: response.data.status || 'ok',
      data: response.data,
    };
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      console.warn('[AI Service] Not reachable — connection refused. Is the AI service running?');
    } else if (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') {
      console.warn('[AI Service] Request timed out.');
    } else {
      console.warn('[AI Service] Unexpected error:', error.message);
    }
    return {
      reachable: false,
      status: 'unavailable',
      error: 'AI service is currently unavailable',
    };
  }
}

/**
 * Sends a prescription document (image or PDF buffer) to the Python FastAPI AI service
 * for OCR, structured entity extraction, and confidence assessment.
 *
 * @param {Object} options
 * @param {Buffer} options.fileBuffer - Raw file binary
 * @param {string} options.fileName - Original or sanitized file name
 * @param {string} options.mimeType - Document MIME type (e.g., application/pdf, image/jpeg)
 * @param {Object} [options.metadata] - Optional additional context
 * @returns {Promise<Object>} Structured PrescriptionAnalysisResponse
 */
async function analyzePrescriptionDocument({ fileBuffer, fileName, mimeType, metadata = {} }) {
  try {
    const formData = new FormData();
    const blob = new Blob([fileBuffer], { type: mimeType });
    formData.append('file', blob, fileName);

    if (metadata && Object.keys(metadata).length > 0) {
      formData.append('metadata', JSON.stringify(metadata));
    }

    const response = await axios.post(`${AI_SERVICE_URL}/api/v1/prescription/analyze`, formData, {
      timeout: AI_ANALYSIS_TIMEOUT,
      headers: {
        // Node's native FormData sets appropriate multipart boundaries automatically
      },
    });

    return response.data;
  } catch (err) {
    if (err.code === 'ECONNREFUSED') {
      const connErr = new Error(
        'AI microservice is offline or unreachable on port 8000. Please start the AI service.'
      );
      connErr.status = 503;
      throw connErr;
    }

    if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
      const timeoutErr = new Error(
        'Prescription analysis request timed out. The document may be too large or complex.'
      );
      timeoutErr.status = 504;
      throw timeoutErr;
    }

    if (err.response && err.response.data) {
      const detail = err.response.data.detail || err.response.data.message || 'Prescription intelligence failed';
      const apiErr = new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
      apiErr.status = err.response.status;
      throw apiErr;
    }

    throw err;
  }
}

/**
 * Calls the Python AI microservice to generate patient-friendly multilingual explanations.
 * Supports: English ('en'), Telugu ('te'), Hindi ('hi'), Tamil ('ta'), Kannada ('kn'), Malayalam ('ml').
 */
async function generatePrescriptionExplanation({
  prescriptionId,
  language = 'en',
  doctorName = '',
  clinicOrHospital = '',
  prescriptionDate = '',
  generalInstructions = '',
  verifiedMedicines = [],
  unresolvedWarnings = [],
}) {
  try {
    const payload = {
      prescriptionId: String(prescriptionId),
      language,
      doctorName,
      clinicOrHospital,
      prescriptionDate,
      generalInstructions,
      verifiedMedicines,
      unresolvedWarnings,
    };

    const response = await axios.post(
      `${AI_SERVICE_URL}/api/v1/prescription/explain`,
      payload,
      {
        timeout: 30000,
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    return response.data;
  } catch (err) {
    if (err.code === 'ECONNREFUSED') {
      const connErr = new Error(
        'AI microservice is offline or unreachable on port 8000. Please start the AI service.'
      );
      connErr.status = 503;
      throw connErr;
    }

    if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
      const timeoutErr = new Error(
        'Prescription explanation request timed out.'
      );
      timeoutErr.status = 504;
      throw timeoutErr;
    }

    if (err.response && err.response.data) {
      const detail =
        err.response.data.detail ||
        err.response.data.message ||
        'Prescription explanation generation failed';
      const apiErr = new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
      apiErr.status = err.response.status;
      throw apiErr;
    }

    throw err;
  }
}

/**
 * Calls the Python AI microservice for Phase 9 Multilingual Voice Assistant responses.
 */
async function generateVoiceAssistantResponse({
  message,
  language = 'en',
  conversation_history = [],
  patient_context = {},
}) {
  try {
    const response = await axios.post(
      `${AI_SERVICE_URL}/api/v1/voice-assistant/respond`,
      {
        message,
        language,
        conversation_history,
        patient_context,
      },
      {
        timeout: 30000,
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    return response.data;
  } catch (err) {
    if (err.code === 'ECONNREFUSED') {
      const connErr = new Error(
        'AI voice assistant service is offline or unreachable on port 8000.'
      );
      connErr.status = 503;
      throw connErr;
    }

    if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
      const timeoutErr = new Error('Voice assistant request timed out.');
      timeoutErr.status = 504;
      throw timeoutErr;
    }

    if (err.response && err.response.data) {
      const detail =
        err.response.data.detail ||
        err.response.data.message ||
        'Voice assistant failed to generate a response';
      const apiErr = new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
      apiErr.status = err.response.status;
      throw apiErr;
    }

    throw err;
  }
}

module.exports = {
  checkAiServiceHealth,
  analyzePrescriptionDocument,
  generatePrescriptionExplanation,
  generateVoiceAssistantResponse,
  AI_SERVICE_URL,
};
