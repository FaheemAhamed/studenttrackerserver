import Redis from 'ioredis';
import { env } from './env.js';

const useTls = env.REDIS_URL.startsWith('rediss://');

export const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  ...(useTls ? { tls: { rejectUnauthorized: false } } : {}),
});

redis.on('error', (err) => {
  if (env.NODE_ENV !== 'test') {
    console.error('[Redis] Connection error:', err.message);
  }
});

export async function connectRedis() {
  if (redis.status === 'ready' || redis.status === 'connecting') {
    return;
  }
  await redis.connect();
}

export async function disconnectRedis() {
  if (redis.status !== 'end') {
    await redis.quit();
  }
}
