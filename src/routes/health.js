import { prisma } from '../config/prisma.js';
import { redis } from '../config/redis.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ApiResponse } from '../utils/ApiResponse.js';

export async function healthCheckHandler(_req, res) {
  const [dbResult, redisResult] = await Promise.allSettled([
    prisma.$queryRaw`SELECT 1`,
    redis.status === 'ready' ? redis.ping() : Promise.resolve(redis.status),
  ]);

  const dbStatus = dbResult.status === 'fulfilled' ? 'connected' : 'error';
  const redisStatus =
    redisResult.status === 'fulfilled'
      ? redisResult.value === 'PONG'
        ? 'connected'
        : String(redisResult.value)
      : 'error';

  const healthy = dbStatus === 'connected';
  const payload = {
    status: healthy ? 'ok' : 'degraded',
    uptimeSeconds: Math.floor(process.uptime()),
    database: dbStatus,
    redis: redisStatus,
    timestamp: new Date().toISOString(),
  };

  if (!healthy) {
    return res.status(HTTP_STATUS.SERVICE_UNAVAILABLE).json({
      success: false,
      message: 'Edvance API degraded: database unavailable',
      data: payload,
    });
  }

  return ApiResponse.success(res, HTTP_STATUS.OK, 'Edvance API healthy', payload);
}
