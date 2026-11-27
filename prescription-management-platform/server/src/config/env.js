/**
 * Validates required environment variables and exits with a clear message if any are missing.
 * Call this once at application startup.
 *
 * Phase 2 adds JWT secrets to the required list.
 */
function validateEnv() {
  const isProduction = process.env.NODE_ENV === 'production';
  const required = ['PORT'];

  if (isProduction) {
    required.push('MONGODB_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET');
  }

  const missing = required.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    console.error('[Config] Missing required environment variables:', missing.join(', '));
    console.error('[Config] Please copy .env.example to .env and fill in the values.');
    process.exit(1);
  }

  if (!isProduction) {
    if (!process.env.MONGODB_URI) {
      console.warn('[Config] Notice: MONGODB_URI is not set. Database will run in disconnected mode.');
    }
    if (!process.env.JWT_ACCESS_SECRET || !process.env.JWT_REFRESH_SECRET) {
      console.warn('[Config] Notice: Using fallback development JWT secrets. Set JWT_ACCESS_SECRET in .env for production.');
    }
  }
}

module.exports = { validateEnv };
