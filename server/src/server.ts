import { createServer } from 'node:http';

import { app } from './app.js';
import { config } from './config.js';
import { db } from './db.js';
import { logger } from './logger.js';
import { createSocketServer } from './socket.js';

const httpServer = createServer(app);
createSocketServer(httpServer);

httpServer.listen(config.PORT, () => logger.info({ port: config.PORT }, 'Relay API listening'));

async function shutdown(signal: string) {
  logger.info({ signal }, 'Shutting down');
  httpServer.close(async () => {
    await db.$disconnect();
    process.exit(0);
  });
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
