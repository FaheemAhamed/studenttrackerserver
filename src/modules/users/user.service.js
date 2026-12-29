import { prisma } from '../../config/prisma.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ApiError } from '../../utils/ApiError.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { invalidateAuthUserCache } from '../../middlewares/authenticate.middleware.js';

const USER_PUBLIC_SELECT = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
};

export async function listUsers({ page = 1, limit = 20, search, role, isActive }) {
  const where = {
    ...(role ? { role } : {}),
    ...(isActive !== undefined ? { isActive } : {}),
    ...(search
      ? {
          OR: [
            { fullName: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: USER_PUBLIC_SELECT,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  return { items, total, page, limit };
}

export async function getUserById(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      ...USER_PUBLIC_SELECT,
      studentProfile: true,
      mentorProfile: true,
    },
  });

  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }
  return user;
}

export async function updateEmail(userId, newEmail) {
  const existing = await prisma.user.findUnique({ where: { email: newEmail } });
  if (existing && existing.id !== userId) {
    throw new ApiError(HTTP_STATUS.CONFLICT, 'Email address is already in use');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.user.update({
      where: { id: userId },
      data: { email: newEmail },
      select: USER_PUBLIC_SELECT,
    });

    await recordAuditLog(
      {
        actorId: userId,
        action: 'USER_EMAIL_UPDATED',
        entityType: 'User',
        entityId: userId,
        details: { newEmail },
      },
      tx
    );

    return u;
  });

  await invalidateAuthUserCache(userId);
  return updated;
}

export async function updateMyProfile(userId, { fullName, email }) {
  if (email) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing && existing.id !== userId) {
      throw new ApiError(HTTP_STATUS.CONFLICT, 'Email address is already in use');
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.user.update({
      where: { id: userId },
      data: {
        ...(fullName ? { fullName } : {}),
        ...(email ? { email } : {}),
      },
      select: USER_PUBLIC_SELECT,
    });

    await recordAuditLog(
      {
        actorId: userId,
        action: 'USER_PROFILE_UPDATED',
        entityType: 'User',
        entityId: userId,
        details: {
          ...(fullName ? { fullName } : {}),
          ...(email ? { email } : {}),
        },
      },
      tx
    );

    return u;
  });

  await invalidateAuthUserCache(userId);
  return updated;
}

export async function updateUserActiveStatus(actorId, targetUserId, isActive) {
  const existing = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!existing) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.user.update({
      where: { id: targetUserId },
      data: { isActive },
      select: USER_PUBLIC_SELECT,
    });

    await recordAuditLog(
      {
        actorId,
        action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
        entityType: 'User',
        entityId: targetUserId,
      },
      tx
    );

    return u;
  });

  await invalidateAuthUserCache(targetUserId);
  return updated;
}
