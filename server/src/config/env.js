'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

/**
 * Reads an integer env var, falling back to a default when unset or unparseable.
 */
function intFromEnv(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;

  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed) || parsed <= 0) {
    throw new Error(`Environment variable ${name} must be a positive integer, got "${raw}"`);
  }
  return parsed;
}

const SERVER_ROOT = path.resolve(__dirname, '../..');
const dbPath = process.env.DB_PATH || './data/chat.db';

const config = {
  port: intFromEnv('PORT', 4000),
  clientOrigin: process.env.CLIENT_ORIGIN || '*',
  // Resolved against server/ so the app can be started from any working directory.
  dbPath: path.isAbsolute(dbPath) ? dbPath : path.resolve(SERVER_ROOT, dbPath),
  messageMaxLength: intFromEnv('MESSAGE_MAX_LENGTH', 1000),
  usernameMaxLength: intFromEnv('USERNAME_MAX_LENGTH', 24),
  historyPageSize: intFromEnv('HISTORY_PAGE_SIZE', 50),
  historyMaxPageSize: intFromEnv('HISTORY_MAX_PAGE_SIZE', 200),
  // How long a user stays "typing" without a refresh from the client.
  typingTimeoutMs: 4000,
};

module.exports = config;
