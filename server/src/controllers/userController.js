'use strict';

const presenceStore = require('../sockets/presenceStore');

/** GET /api/users — usernames with at least one live socket right now. */
function getOnlineUsers(req, res) {
  const users = presenceStore.getOnlineUsers();
  res.json({ users, count: users.length });
}

module.exports = { getOnlineUsers };
