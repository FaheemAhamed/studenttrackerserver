import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MESSAGES } from '../constants/messages.js';
import { prisma } from '../config/prisma.js';
import { redis } from '../config/redis.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/generateToken.js';

const AUTH_USER_TTL_SECONDS = 60;

export async function invalidateAuthUserCache(userId) {
  if (!userId || redis.status !== 'ready') return;
  try {
    await redis.del(`auth:user:${userId}`);
  } catch {
    // Non-blocking cache invalidation
  }
}

export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.UNAUTHORIZED);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.UNAUTHORIZED);
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.UNAUTHORIZED);
  }

  const userCacheKey = `auth:user:${decoded.sub}`;
  let user = null;

  if (redis.status === 'ready') {
    const keys = decoded.jti ? [`bl:access:${decoded.jti}`, userCacheKey] : [userCacheKey];
    const results = await redis.mget(...keys);

    if (decoded.jti) {
      if (results[0]) {
        throw new ApiError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.UNAUTHORIZED);
      }
      if (results[1]) {
        try {
          user = JSON.parse(results[1]);
        } catch {
          user = null;
        }
      }
    } else if (results[0]) {
      try {
        user = JSON.parse(results[0]);
      } catch {
        user = null;
      }
    }
  }

  if (!user) {
    user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        mentorProfile: {
          select: {
            id: true,
            employeeId: true,
            photoUrl: true,
            approvalStatus: true,
            isActive: true,
          },
        },
        studentProfile: { select: { id: true } },
      },
    });

    if (user && redis.status === 'ready') {
      redis.set(userCacheKey, JSON.stringify(user), 'EX', AUTH_USER_TTL_SECONDS).catch(() => {});
    }
  }

  if (!user) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.UNAUTHORIZED);
  }

  if (!user.isActive) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.ACCOUNT_INACTIVE);
  }

  req.user = user;
  req.tokenPayload = decoded;
  next();
});
