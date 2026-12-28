import { prisma } from '../config/prisma.js';
import { redis } from '../config/redis.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ApiResponse } from '../utils/ApiResponse.js';

export async function healthCheckHandler(_req, res) {
  let dbStatus = 'disconnected';
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbStatus = 'connected';
  } catch {
    dbStatus = 'error';
  }

  let redisStatus = redis.status;
  if (redis.status === 'ready') {
    try {
      await redis.ping();
      redisStatus = 'connected';
    } catch {
      redisStatus = 'error';
    }
  }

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
