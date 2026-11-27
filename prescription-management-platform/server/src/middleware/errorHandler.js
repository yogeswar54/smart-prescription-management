/**
 * Centralized error handling middleware.
 * Must have four parameters (err, req, res, next) for Express to treat it as an error handler.
 */
function errorHandler(err, req, res, next) {
  // Default to 500 internal server error
  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || 'An unexpected error occurred';

  // Do not expose stack traces in production
  const response = {
    success: false,
    error: message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  };

  console.error(`[Error] ${req.method} ${req.path} — ${statusCode}: ${message}`);

  res.status(statusCode).json(response);
}

module.exports = { errorHandler };
