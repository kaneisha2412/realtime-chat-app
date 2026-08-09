'use strict';

const { getDatabase } = require('./index');

/**
 * Data access for messages. Nothing above this layer writes SQL, and this layer
 * knows nothing about HTTP or sockets.
 *
 * Rows are mapped to camelCase at the boundary so the rest of the app never sees
 * the snake_case column names.
 */

function toMessage(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    text: row.text,
    createdAt: row.created_at,
  };
}

/**
 * @param {{id: string, username: string, text: string, createdAt: number}} message
 * @returns {{id: string, username: string, text: string, createdAt: number}}
 */
function insert(message) {
  const stmt = getDatabase().prepare(
    'INSERT INTO messages (id, username, text, created_at) VALUES (?, ?, ?, ?)'
  );
  stmt.run(message.id, message.username, message.text, message.createdAt);
  return message;
}

/**
 * Most recent messages, returned oldest → newest so a client can append them
 * directly to the bottom of the list.
 *
 * @param {{limit?: number, before?: number|null}} options
 *   `before` is an epoch-ms cursor: only messages strictly older than it are returned.
 */
function findRecent({ limit = 50, before = null } = {}) {
  const db = getDatabase();

  const rows = before
    ? db
        .prepare(
          'SELECT * FROM messages WHERE created_at < ? ORDER BY created_at DESC, id DESC LIMIT ?'
        )
        .all(before, limit)
    : db
        .prepare('SELECT * FROM messages ORDER BY created_at DESC, id DESC LIMIT ?')
        .all(limit);

  return rows.reverse().map(toMessage);
}

function count() {
  return getDatabase().prepare('SELECT COUNT(*) AS total FROM messages').get().total;
}

module.exports = { insert, findRecent, count };
