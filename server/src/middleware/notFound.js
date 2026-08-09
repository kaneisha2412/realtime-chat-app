'use strict';

const AppError = require('../utils/AppError');

/** Converts an unmatched route into an AppError so it renders like every other failure. */
function notFound(req, res, next) {
  next(AppError.notFound(`Route ${req.method} ${req.originalUrl} does not exist.`));
}

module.exports = notFound;
