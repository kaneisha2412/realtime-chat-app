'use strict';

const { nanoid } = require('nanoid');

const config = require('../config/env');
const messageRepository = require('../db/messageRepository');
const { broadcast } = require('../sockets/io');
const events = require('../sockets/events');
const { createMessageSchema, historyQuerySchema, parseOrThrow } = require('../validation/schemas');

/**
 * All message writes funnel through here — the REST controller and the socket
 * handler both call `createMessage`, so persistence, validation and the
 * real-time broadcast happen exactly once and in the same order.
 */

/**
 * @param {{username: string, text: string, clientId?: string}} input
 * @returns {{id: string, username: string, text: string, createdAt: number, clientId?: string}}
 */
function createMessage(input) {
  const { username, text, clientId } = parseOrThrow(createMessageSchema, input);

  const message = {
    id: nanoid(),
    username,
    text,
    createdAt: Date.now(),
  };

  messageRepository.insert(message);

  // clientId is echoed to clients but deliberately not persisted: it only exists
  // to reconcile a sender's optimistic bubble with the authoritative copy.
  broadcast(events.MESSAGE_NEW, clientId ? { ...message, clientId } : message);

  return message;
}

/**
 * @param {{limit?: number|string, before?: number|string}} query
 * @returns {{messages: Array, limit: number, hasMore: boolean}}
 */
function listMessages(query = {}) {
  const { limit, before } = parseOrThrow(historyQuerySchema, query);

  // Fetch one extra row to tell the client whether an older page exists.
  const rows = messageRepository.findRecent({ limit: limit + 1, before: before ?? null });
  const hasMore = rows.length > limit;
  const messages = hasMore ? rows.slice(rows.length - limit) : rows;

  return { messages, limit, hasMore };
}

function getMessageCount() {
  return messageRepository.count();
}

module.exports = {
  createMessage,
  listMessages,
  getMessageCount,
  limits: {
    messageMaxLength: config.messageMaxLength,
    usernameMaxLength: config.usernameMaxLength,
  },
};
