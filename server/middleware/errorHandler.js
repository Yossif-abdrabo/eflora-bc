/**
 * Centralised 404 + error handling so every route returns a consistent JSON shape:
 *   { error: { message, details? } }
 */
function notFound(req, res, next) {
  const err = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  err.status = 404;
  next(err);
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let details;

  // Mongoose schema validation → 400 with per-field messages
  if (err.name === 'ValidationError') {
    status = 400;
    details = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
  }
  // Bad ObjectId in a URL param → 400
  if (err.name === 'CastError') {
    status = 400;
    err.message = `Invalid ${err.path === '_id' ? 'id' : err.path}: ${err.value}`;
  }
  // Multer file-size errors
  if (err.code === 'LIMIT_FILE_SIZE') status = 413;

  if (status >= 500) console.error(err);

  res.status(status).json({
    error: {
      message: status >= 500 ? 'Internal server error' : err.message,
      ...(details && { details }),
    },
  });
}

module.exports = { notFound, errorHandler };
