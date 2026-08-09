'use strict';

const events = require('./events');
const presenceStore = require('./presenceStore');
const messageService = require('../services/messageService');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const { joinSchema, socketMessageSchema, parseOrThrow } = require('../validation/schemas');

/**
 * Wraps a socket handler so a thrown error is reported back to that one client
 * instead of taking the process down. Socket.io does not catch handler throws
 * for us, so without this a single malformed payload would crash the server.
 */
function safeHandler(socket, name, handler) {
  return (payload) => {
    try {
      handler(payload);
    } catch (error) {
      if (error instanceof AppError) {
        socket.emit(events.APP_ERROR, error.toJSON());
      } else {
        logger.error(`Unhandled error in socket handler "${name}":`, error);
        socket.emit(events.APP_ERROR, {
          code: 'INTERNAL_ERROR',
          message: 'Something went wrong handling that request.',
        });
      }
    }
  };
}

function registerSocketHandlers(io) {
  /** Pushes the current online list to everyone. */
  function broadcastPresence() {
    io.emit(events.USERS_ONLINE, presenceStore.getOnlineUsers());
  }

  /**
   * Typing is per-recipient (you never see yourself), so each socket gets its
   * own filtered list rather than one shared broadcast.
   */
  function broadcastTyping() {
    for (const [socketId, connected] of io.sockets.sockets) {
      connected.emit(events.TYPING_UPDATE, presenceStore.getTypingUsers(socketId));
    }
  }

  io.on('connection', (socket) => {
    logger.info(`Socket connected: ${socket.id}`);

    // A newly connected socket needs the current state before it does anything.
    socket.emit(events.USERS_ONLINE, presenceStore.getOnlineUsers());
    socket.emit(events.TYPING_UPDATE, presenceStore.getTypingUsers(socket.id));

    socket.on(
      events.USER_JOIN,
      safeHandler(socket, events.USER_JOIN, (payload) => {
        const { username } = parseOrThrow(joinSchema, payload);
        presenceStore.join(socket.id, username);
        logger.info(`"${username}" joined (${socket.id})`);
        broadcastPresence();
      })
    );

    socket.on(
      events.MESSAGE_SEND,
      safeHandler(socket, events.MESSAGE_SEND, (payload) => {
        const username = presenceStore.getUsername(socket.id);
        if (!username) {
          throw new AppError('Join with a username before sending messages.', 401, 'NOT_JOINED');
        }

        const { text, clientId } = parseOrThrow(socketMessageSchema, payload);

        // Sending implies you stopped typing.
        presenceStore.stopTyping(socket.id);

        // createMessage persists and broadcasts `message:new` to everyone,
        // including this socket — the sender reconciles via clientId.
        messageService.createMessage({ username, text, clientId });
        broadcastTyping();
      })
    );

    socket.on(
      events.TYPING_START,
      safeHandler(socket, events.TYPING_START, () => {
        if (!presenceStore.isJoined(socket.id)) return;
        presenceStore.startTyping(socket.id, broadcastTyping);
        broadcastTyping();
      })
    );

    socket.on(
      events.TYPING_STOP,
      safeHandler(socket, events.TYPING_STOP, () => {
        presenceStore.stopTyping(socket.id);
        broadcastTyping();
      })
    );

    socket.on('disconnect', (reason) => {
      const username = presenceStore.getUsername(socket.id);
      presenceStore.leave(socket.id);
      logger.info(`Socket disconnected: ${socket.id}${username ? ` (${username})` : ''} — ${reason}`);
      broadcastPresence();
      broadcastTyping();
    });

    // Transport-level failures arrive here; log them but keep the server alive.
    socket.on('error', (error) => {
      logger.error(`Socket error on ${socket.id}:`, error);
    });
  });
}

module.exports = { registerSocketHandlers };
