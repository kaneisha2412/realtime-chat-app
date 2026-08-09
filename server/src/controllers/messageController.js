'use strict';

const messageService = require('../services/messageService');

/**
 * GET /api/messages?limit=50&before=<epochMs>
 * Returns the page oldest → newest, ready to append to the bottom of a list.
 */
function getMessages(req, res) {
  const { messages, limit, hasMore } = messageService.listMessages(req.query);
  res.json({
    messages,
    // Cursor for the next (older) page; null when the beginning is reached.
    nextCursor: hasMore && messages.length > 0 ? messages[0].createdAt : null,
    limit,
    hasMore,
  });
}

/**
 * POST /api/messages
 * Persists the message and broadcasts it over Socket.io, so an HTTP-created
 * message shows up live in every open client.
 */
function postMessage(req, res) {
  const message = messageService.createMessage(req.body);
  res.status(201).json({ message });
}

module.exports = { getMessages, postMessage };
