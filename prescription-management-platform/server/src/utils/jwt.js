const jwt = require('jsonwebtoken');

/**
 * JWT token utilities.
 *
 * Access tokens: short-lived (15 min default), sent in response body,
 *   stored in React memory (never localStorage).
 *
 * Refresh tokens: long-lived (7 days default), stored in HTTP-only cookie.
 *   This means JS cannot read them — protects against XSS attacks.
 *
 * We sign with separate secrets so a leaked access secret cannot be used
 * to forge refresh tokens and vice versa.
 */

const ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET || 'mediscript_access_dev_secret_do_not_use_in_prod';
const REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET || 'mediscript_refresh_dev_secret_do_not_use_in_prod';
const ACCESS_EXPIRES = process.env.ACCESS_TOKEN_EXPIRES_IN || '15m';
const REFRESH_EXPIRES = process.env.REFRESH_TOKEN_EXPIRES_IN || '7d';

function generateAccessToken(payload) {
  if (!ACCESS_SECRET) throw new Error('JWT_ACCESS_SECRET is not configured');
  return jwt.sign(payload, ACCESS_SECRET, { expiresIn: ACCESS_EXPIRES });
}

function generateRefreshToken(payload) {
  if (!REFRESH_SECRET) throw new Error('JWT_REFRESH_SECRET is not configured');
  return jwt.sign(payload, REFRESH_SECRET, { expiresIn: REFRESH_EXPIRES });
}

function verifyAccessToken(token) {
  if (!ACCESS_SECRET) throw new Error('JWT_ACCESS_SECRET is not configured');
  return jwt.verify(token, ACCESS_SECRET);
}

function verifyRefreshToken(token) {
  if (!REFRESH_SECRET) throw new Error('JWT_REFRESH_SECRET is not configured');
  return jwt.verify(token, REFRESH_SECRET);
}

/**
 * Returns seconds until the refresh token expires.
 * Used to set a matching cookie maxAge.
 */
function refreshTokenExpiryMs() {
  // Parse "7d" → 7 * 24 * 60 * 60 * 1000 ms
  const str = REFRESH_EXPIRES;
  const unit = str.slice(-1);
  const value = parseInt(str.slice(0, -1), 10);
  const map = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return value * (map[unit] || 1000);
}

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  refreshTokenExpiryMs,
};
