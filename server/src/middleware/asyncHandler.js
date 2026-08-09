'use strict';

/**
 * Forwards rejected promises to Express's error middleware.
 *
 * The current controllers are synchronous (better-sqlite3 is a sync driver), but
 * wrapping them keeps the error path correct if any of them later await.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
