/**
 * Creates an error that the global error handler turns into a response with this status and message.
 */
function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

module.exports = { httpError };
