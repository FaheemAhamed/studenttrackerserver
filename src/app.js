import express from 'express';
import compression from 'compression';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { healthCheckHandler } from './routes/health.js';
import { createRateLimiter } from './middlewares/rate-limit.middleware.js';
import { notFoundMiddleware } from './middlewares/not-found.middleware.js';
import { errorMiddleware } from './middlewares/error.middleware.js';

const LOCAL_DEV_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];

export function createApp() {
  const app = express();
  const allowedOrigins = new Set([...env.CLIENT_URLS, ...LOCAL_DEV_ORIGINS]);

  app.set('trust proxy', 1);

  app.use(helmet());
  // Gzip/deflate JSON responses (list and dashboard payloads are large and compress well).
  app.use(compression());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, '');
        return callback(null, allowedOrigins.has(normalized));
      },
      credentials: true,
      maxAge: 86400,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  app.get('/', healthCheckHandler);
  app.get('/health', healthCheckHandler);

  app.use(
    '/api',
    createRateLimiter({
      windowMs: 15 * 60 * 1000,
      max: 300,
      prefix: 'rl:global:',
      useRedisStore: false,
    })
  );

  app.use('/api/v1', routes);

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}

export default createApp();
