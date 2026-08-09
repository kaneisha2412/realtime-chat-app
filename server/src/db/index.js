'use strict';

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const config = require('../config/env');
const logger = require('../utils/logger');

let db = null;

/**
 * Opens the SQLite database (creating the file and its directory if needed) and
 * applies the schema. Safe to call more than once — the connection is a singleton.
 */
function initDatabase() {
  if (db) return db;

  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

  db = new Database(config.dbPath);
  // WAL lets readers continue while a write is in flight, which matters once
  // several sockets are appending messages concurrently.
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(schema);

  logger.info(`SQLite ready at ${config.dbPath}`);
  return db;
}

/** Returns the open connection, initialising it on first use. */
function getDatabase() {
  return db || initDatabase();
}

function closeDatabase() {
  if (!db) return;
  db.close();
  db = null;
  logger.info('SQLite connection closed');
}

module.exports = { initDatabase, getDatabase, closeDatabase };
