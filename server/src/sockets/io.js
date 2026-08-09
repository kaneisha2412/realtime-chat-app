'use strict';

const { Server } = require('socket.io');

const config = require('../config/env');

/**
 * Holds the Socket.io server instance so non-socket code (the REST controller)
 * can broadcast too. This is what keeps REST and WebSocket writes on a single
 * path: a message created over HTTP still reaches every connected client live.
 */
let io = null;

function initIO(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: config.clientOrigin === '*' ? true : config.clientOrigin.split(',').map((o) => o.trim()),
      methods: ['GET', 'POST'],
    },
    // Both sides declare a peer dead after pingInterval + pingTimeout. The
    // defaults (25s + 20s) mean a client can sit on a dead connection for 45
    // seconds before noticing; 15s keeps presence honest while still tolerating
    // a brief network hiccup rather than dropping on the first missed beat.
    pingInterval: 10000,
    pingTimeout: 5000,
  });
  return io;
}

/** @returns {import('socket.io').Server|null} null before the server has started. */
function getIO() {
  return io;
}

/**
 * Emits to all connected clients. A no-op if the socket server is not up yet,
 * so callers never have to null-check.
 */
function broadcast(event, payload) {
  if (!io) return false;
  io.emit(event, payload);
  return true;
}

module.exports = { initIO, getIO, broadcast };
