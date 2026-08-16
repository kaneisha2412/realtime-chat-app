import path from 'node:path';

import cors from 'cors';
import express, { type ErrorRequestHandler, type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { ZodError } from 'zod';

import { allowedOrigins, config } from './config.js';
import { AppError } from './errors.js';
import { logger } from './logger.js';
import { router } from './routes.js';

export const app: Express = express();

app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      scriptSrc: ["'self'", "'unsafe-inline'"],
      connectSrc: ["'self'", 'ws:', 'wss:']
    }
  }
}));
app.use(pinoHttp({ logger }));
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use('/api', router);

if (config.WEB_DIST_PATH) {
  app.use(express.static(config.WEB_DIST_PATH, { index: 'index.html', maxAge: '1h' }));
  app.use((request, response, next) => {
    if (request.method === 'GET' && request.accepts('html')) {
      return response.status(404).sendFile(path.join(config.WEB_DIST_PATH!, '404.html'));
    }
    next();
  });
}

app.use((_request, _response, next) => next(new AppError('Route not found.', 404, 'NOT_FOUND')));

const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ZodError) {
    return response.status(422).json({
      error: { code: 'VALIDATION_ERROR', message: error.issues[0]?.message ?? 'Request validation failed.', issues: error.issues }
    });
  }
  if (error instanceof AppError) {
    return response.status(error.status).json({ error: { code: error.code, message: error.message } });
  }
  if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
    return response.status(409).json({ error: { code: 'CONFLICT', message: 'That value already exists.' } });
  }
  logger.error(error);
  return response.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong.' } });
};

app.use(errorHandler);
