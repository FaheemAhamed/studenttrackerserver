import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { redis } from '../config/redis.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';

function createStore(prefix, useRedisStore) {
  if (!useRedisStore || redis.status !== 'ready') {
    return undefined;
  }
  return new RedisStore({
    prefix,
    sendCommand: (...args) => redis.call(...args),
  });
}

export function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 100,
  prefix = 'rl:api:',
  message = 'Too many requests, please try again later',
  useRedisStore = true,
  skip = undefined,
} = {}) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip,
    store: createStore(prefix, useRedisStore),
    handler: (_req, res) => {
      res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
        success: false,
        message,
        errors: [],
      });
    },
  });
}
