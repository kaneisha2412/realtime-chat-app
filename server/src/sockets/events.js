'use strict';

/**
 * The socket contract, in one place. The mobile client mirrors this file so the
 * two sides cannot drift on an event name typo.
 */
module.exports = {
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
