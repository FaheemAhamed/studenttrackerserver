import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MESSAGES } from '../constants/messages.js';
import { prisma } from '../config/prisma.js';
import { redis } from '../config/redis.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/generateToken.js';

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

  if (decoded.jti && redis.status === 'ready') {
    const blacklisted = await redis.get(`bl:access:${decoded.jti}`);
    if (blacklisted) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.UNAUTHORIZED);
    }
  }

  const user = await prisma.user.findUnique({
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
