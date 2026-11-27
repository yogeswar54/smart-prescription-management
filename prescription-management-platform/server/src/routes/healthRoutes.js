const express = require('express');
const router = express.Router();
const { getHealth, getAiHealth } = require('../controllers/healthController');

// GET /api/v1/health — Backend health check
router.get('/health', getHealth);

// GET /api/v1/ai/health — AI service health (proxied through backend)
router.get('/ai/health', getAiHealth);

module.exports = router;
