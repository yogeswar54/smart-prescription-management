const mongoose = require('mongoose');

/**
 * Connects to MongoDB using the MONGODB_URI environment variable.
 * Handles success, failure, and disconnection events.
 */
async function connectDatabase() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI environment variable is not set. Please configure it in your .env file.');
  }

  try {
    await mongoose.connect(uri);
    console.log('[Database] MongoDB connected successfully');
  } catch (error) {
    // Log the error type without exposing credentials
    console.error('[Database] Connection failed:', error.message.replace(/\/\/.*@/, '//***@'));
    throw error;
  }
}

/**
 * Returns the current MongoDB connection state as a readable string.
 */
function getDatabaseStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] || 'unknown';
}

// Log disconnection events
mongoose.connection.on('disconnected', () => {
  console.warn('[Database] MongoDB disconnected');
});

mongoose.connection.on('error', (err) => {
  console.error('[Database] MongoDB error:', err.message);
});

module.exports = { connectDatabase, getDatabaseStatus };
