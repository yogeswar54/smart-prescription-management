require('dotenv').config();
const { validateEnv } = require('./config/env');
const { connectDatabase } = require('./config/database');
const app = require('./app');

// Validate environment variables before anything else
validateEnv();

const PORT = process.env.PORT || 4000;

/**
 * Starts the Express server.
 * Database connection is attempted but a failure does not stop the server
 * from starting — the health endpoint will accurately report db as disconnected.
 */
async function startServer() {
  try {
    await connectDatabase();

    // Phase 7: Start the medication reminder worker after DB is connected
    const { startReminderWorker } = require('./services/reminderWorker');
    startReminderWorker();
  } catch (error) {
    console.warn(
      '[Server] Starting without database connection. Set MONGODB_URI in .env to connect.'
    );
  }

  app.listen(PORT, () => {
    console.log(`\n[Server] 🚀 Prescription Platform Server running`);
    console.log(`[Server] Environment : ${process.env.NODE_ENV || 'development'}`);
    console.log(`[Server] Port        : ${PORT}`);
    console.log(`[Server] Health URL  : http://localhost:${PORT}/api/v1/health`);
    console.log(`[Server] Auth API    : http://localhost:${PORT}/api/v1/auth`);
    console.log(`[Server] AI Health   : http://localhost:${PORT}/api/v1/ai/health\n`);
  });
}

startServer();
