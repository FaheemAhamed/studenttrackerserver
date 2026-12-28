import { env } from './config/env.js';
import { disconnectPrisma, prisma } from './config/prisma.js';
import { connectRedis, disconnectRedis } from './config/redis.js';
import { createApp } from './app.js';

let server;

async function startServer() {
  await prisma.$connect();
  console.info('[PostgreSQL] Connected via Prisma');

  try {
    await connectRedis();
    console.info('[Redis] Connected');
  } catch (err) {
    console.warn('[Redis] Initial connection failed (will retry on demand):', err.message);
  }

  const app = createApp();
  server = app.listen(env.PORT, () => {
    console.info(`[Edvance Server] Running on port ${env.PORT} (${env.NODE_ENV})`);
  });
}

async function shutdown(signal) {
  console.info(`[Edvance Server] Received ${signal}. Shutting down gracefully...`);

  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }

  await Promise.allSettled([disconnectPrisma(), disconnectRedis()]);
  console.info('[Edvance Server] Database and Redis connections closed');
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer().catch(async (err) => {
  console.error('[Edvance Server] Failed to start:', err);
  await Promise.allSettled([disconnectPrisma(), disconnectRedis()]);
  process.exit(1);
});
