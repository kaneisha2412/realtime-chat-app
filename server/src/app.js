'use strict';

const cors = require('cors');
const express = require('express');

const config = require('./config/env');
const routes = require('./routes');
const errorHandler = require('./middleware/errorHandler');
const notFound = require('./middleware/notFound');

/**
 * Builds the Express app. Kept separate from server.js so the app can be
 * imported and exercised without opening a port.
 */
function createApp() {
  const app = express();

  app.use(
    cors({
      origin: config.clientOrigin === '*' ? true : config.clientOrigin.split(',').map((o) => o.trim()),
    })
  );
  app.use(express.json({ limit: '64kb' }));

  // Friendly root so hitting the bare host does not look broken.
  app.get('/', (req, res) => {
    res.json({
      name: 'Realtime Chat API',
      health: '/api/health',
      endpoints: ['GET /api/messages', 'POST /api/messages', 'GET /api/users'],
    });
  });

  app.use('/api', routes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
