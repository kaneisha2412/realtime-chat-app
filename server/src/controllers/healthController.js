'use strict';

const messageService = require('../services/messageService');
const presenceStore = require('../sockets/presenceStore');

/** GET /api/health — liveness plus a quick view of what the server is holding. */
function getHealth(req, res) {
  res.json({
    status: 'ok',
    uptimeSeconds: Math.round(process.uptime()),
    messageCount: messageService.getMessageCount(),
    onlineUsers: presenceStore.getOnlineUsers().length,
    limits: messageService.limits,
    timestamp: Date.now(),
  });
}

module.exports = { getHealth };
