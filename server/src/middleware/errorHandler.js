'use strict';

const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

/**
 * Terminal error middleware. Every REST failure leaves through here in the shape
 * `{ error: { code, message } }`, so the client only ever parses one format.
 */
// eslint-disable-next-line no-unused-vars -- Express identifies error middleware by arity
function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: err.toJSON() });
  }

  // Body-parser rejects malformed JSON with a SyntaxError carrying a status.
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON.' },
    });
  }

  logger.error(`Unhandled error on ${req.method} ${req.originalUrl}:`, err);
  return res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' },
  });
}

module.exports = errorHandler;
