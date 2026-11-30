const { verifyAccessToken } = require('../utils/jwt');

/**
 * authenticateUser middleware
 *
 * Reads the Bearer access token from the Authorization header,
 * verifies it, and attaches the decoded payload to req.user.
 *
 * Why Bearer token and not a cookie?
 * - The refresh token (long-lived, sensitive) is in an HTTP-only cookie.
 * - The access token (short-lived, 15 min) is kept in React memory and
 *   sent explicitly in the Authorization header.
 * - This is a common pattern that balances security and simplicity.
 */
function authenticateUser(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please log in.',
      errors: [],
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = verifyAccessToken(token);
    // Attach only the safe identity — not the whole DB record
    req.user = {
      sub: decoded.sub,
      role: decoded.role,
      accountStatus: decoded.accountStatus,
    };
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please refresh your token or log in again.',
        errors: [],
        code: 'TOKEN_EXPIRED',
      });
    }
    return res.status(401).json({
      success: false,
      message: 'Invalid authentication token. Please log in again.',
      errors: [],
    });
  }
}

/**
 * authorizeRoles(...roles) middleware factory
 *
 * Usage:  router.get('/admin-only', authenticateUser, authorizeRoles('ADMIN'), handler)
 *
 * Why is this separate from authenticateUser?
 * - Authentication = "who are you?" (verifying identity)
 * - Authorization  = "what can you do?" (checking permissions)
 * - Separating them lets us reuse each piece independently.
 *
 * We NEVER trust the role from the request body — we always use the role
 * from the signed JWT, which was set by the backend at login time.
 */
function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        errors: [],
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You don't have permission to access this resource.",
        errors: [],
      });
    }

    next();
  };
}

/**
 * checkAccountStatus middleware
 *
 * Run after authenticateUser for routes that require an ACTIVE account.
 * This guards against suspended users who still hold a valid (but short-lived) access token.
 */
function checkAccountStatus(req, res, next) {
  if (req.user?.accountStatus === 'SUSPENDED') {
    return res.status(403).json({
      success: false,
      message: 'Your account has been suspended. Please contact support.',
      errors: [],
    });
  }

  if (req.user?.accountStatus === 'PENDING_APPROVAL') {
    return res.status(403).json({
      success: false,
      message: 'Your account is pending approval. Please wait for an administrator to review it.',
      errors: [],
    });
  }

  if (req.user?.accountStatus === 'REJECTED') {
    return res.status(403).json({
      success: false,
      message: 'Your application was rejected by an administrator. Please contact support.',
      errors: [],
    });
  }

  next();
}

module.exports = { authenticateUser, authorizeRoles, checkAccountStatus };
