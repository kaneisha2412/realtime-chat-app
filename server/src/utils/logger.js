'use strict';

/**
 * Minimal timestamped logger. Kept dependency-free on purpose — a real service
 * would swap this for pino/winston, but the call sites would not change.
 */
function format(level, args) {
  return [`[${new Date().toISOString()}] ${level}`, ...args];
}

module.exports = {
  info: (...args) => console.log(...format('INFO ', args)),
  warn: (...args) => console.warn(...format('WARN ', args)),
  error: (...args) => console.error(...format('ERROR', args)),
};
