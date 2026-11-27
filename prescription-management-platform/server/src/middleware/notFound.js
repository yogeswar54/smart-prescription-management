/**
 * Middleware that handles requests to routes that do not exist.
 * Returns a structured 404 JSON response.
 */
function notFound(req, res, next) {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

module.exports = { notFound };
