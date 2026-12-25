const { httpError } = require('../utils/httpError');

/**
 * Middleware: answers requests that matched no route.
 */
function notFound(req, res, next) {
  next(httpError(404, 'Not found'));
}

function statusOf(err) {
  if (err.status) return err.status;
  // Mongoose throws these when the client sends a malformed id or an invalid field value.
  if (err.name === 'CastError' || err.name === 'ValidationError') return 400;
  return 500;
}

/**
 * Turns every error into { success: false, message }.
 * Express recognises an error handler by its four arguments, so `next` must stay.
 */
function errorHandler(err, req, res, next) {
  const status = statusOf(err);

  if (status >= 500) {
    // The client only gets a generic message, so the real error must be logged here.
    console.error(`[Error] ${req.method} ${req.path}`, err);
    return res.status(status).json({ success: false, message: 'Internal Server Error' });
  }

  const message = err.status ? err.message : 'Invalid request data';
  res.status(status).json({ success: false, message });
}

module.exports = { notFound, errorHandler };
