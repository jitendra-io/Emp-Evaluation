const { sendError } = require('../utils/response');

function errorHandler(err, _req, res, _next) {
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal server error';
  const errors = err.errors || [];

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[auth-service] Error:', message);
  }

  return sendError(res, statusCode, message, errors);
}

module.exports = errorHandler;

