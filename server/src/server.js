'use strict';

const http = require('http');

const { createApp } = require('./app');
const config = require('./config/env');
const { initDatabase, closeDatabase } = require('./db');
const { initIO } = require('./sockets/io');
const { registerSocketHandlers } = require('./sockets');
const presenceStore = require('./sockets/presenceStore');
const logger = require('./utils/logger');

function start() {
  // The database must be ready before any request or socket event lands.
  initDatabase();

  const app = createApp();
  const httpServer = http.createServer(app);

  const io = initIO(httpServer);
  registerSocketHandlers(io);

  httpServer.listen(config.port, () => {
    logger.info(`HTTP + Socket.io listening on http://localhost:${config.port}`);
    logger.info(`CORS origin: ${config.clientOrigin}`);
  });

  httpServer.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      logger.error(`Port ${config.port} is already in use. Set PORT in server/.env to something else.`);
      process.exit(1);
    }
    logger.error('HTTP server error:', error);
  });

  /**
   * Close sockets and the database before exiting so nodemon restarts and Ctrl+C
   * do not leave a half-written WAL behind.
   */
  let shuttingDown = false;
  function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`${signal} received — shutting down.`);

    io.close(() => {
      httpServer.close(() => {
        presenceStore.reset();
        closeDatabase();
        process.exit(0);
      });
    });

    // Do not hang forever if a client refuses to let go.
    setTimeout(() => {
      logger.warn('Forcing shutdown after timeout.');
      process.exit(1);
    }, 5000).unref();
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  // A crash in a stray callback should be logged, not silent.
  process.on('unhandledRejection', (reason) => logger.error('Unhandled promise rejection:', reason));
  process.on('uncaughtException', (error) => {
    logger.error('Uncaught exception:', error);
    shutdown('uncaughtException');
  });

  return httpServer;
}

if (require.main === module) {
  start();
}

module.exports = { start };
