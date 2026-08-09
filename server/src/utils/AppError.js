'use strict';

/**
 * An error that is safe to surface to clients.
 *
 * Anything thrown that is NOT an AppError is treated as an unexpected failure by
 * the error handler and reported as a generic 500, so internal details never leak.
 */
class AppError extends Error {
  /**
   * @param {string} message human-readable description
   * @param {number} status HTTP status code
   * @param {string} code stable machine-readable code, e.g. "VALIDATION_ERROR"
   */
  constructor(message, status = 400, code = 'BAD_REQUEST') {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, AppError);
  }

  static badRequest(message, code = 'BAD_REQUEST') {
    return new AppError(message, 400, code);
  }

  static validation(message) {
    return new AppError(message, 400, 'VALIDATION_ERROR');
  }

  static notFound(message = 'Resource not found') {
    return new AppError(message, 404, 'NOT_FOUND');
  }

  /** Serialised shape sent to REST clients and over the `error:app` socket event. */
  toJSON() {
    return { code: this.code, message: this.message };
  }
}

module.exports = AppError;
