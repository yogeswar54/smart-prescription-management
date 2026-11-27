const { getDatabaseStatus } = require('../config/database');
const { checkAiServiceHealth } = require('../services/aiService');

/**
 * GET /api/v1/health
 * Returns the status of the backend server and its database connection.
 */
async function getHealth(req, res) {
  const dbStatus = getDatabaseStatus();

  res.status(200).json({
    success: true,
    service: 'prescription-platform-server',
    status: 'running',
    version: '1.0.0',
    phase: 'Phase 1 — Foundation',
    timestamp: new Date().toISOString(),
    database: {
      status: dbStatus,
      connected: dbStatus === 'connected',
    },
    environment: process.env.NODE_ENV || 'development',
  });
}

/**
 * GET /api/v1/ai/health
 * Checks the Python FastAPI AI service health and reports it.
 * Does not crash if the AI service is unavailable.
 */
async function getAiHealth(req, res) {
  const aiStatus = await checkAiServiceHealth();

  // Use 200 regardless — this endpoint reports status, not an error
  res.status(200).json({
    success: true,
    service: 'ai-service-proxy',
    timestamp: new Date().toISOString(),
    aiService: aiStatus,
  });
}

module.exports = { getHealth, getAiHealth };
