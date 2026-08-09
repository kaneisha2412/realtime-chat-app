/**
 * Mirrors server/src/sockets/events.js. Keeping both sides on named constants
 * turns an event-name typo into an undefined import rather than a silent no-op.
 */
export const EVENTS = {
  // client -> server
  USER_JOIN: 'user:join',
  MESSAGE_SEND: 'message:send',
  TYPING_START: 'typing:start',
  TYPING_STOP: 'typing:stop',

  // server -> client
  MESSAGE_NEW: 'message:new',
  USERS_ONLINE: 'users:online',
  TYPING_UPDATE: 'typing:update',
  APP_ERROR: 'error:app',
};
