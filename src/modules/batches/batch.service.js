import { prisma } from '../../config/prisma.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ROLES } from '../../constants/roles.js';
import { ApiError } from '../../utils/ApiError.js';

export async function createBatch(actorUser, payload) {
  let targetMentorId = payload.mentorId;

  if (actorUser.role === ROLES.MENTOR) {
    const mentor = await prisma.mentorProfile.findUnique({ where: { userId: actorUser.id } });
    if (!mentor) throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
    targetMentorId = mentor.id;
  } else if (!targetMentorId) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'mentorId is required');
  }

  const existing = await prisma.batch.findUnique({ where: { mentorId: targetMentorId } });
  if (existing) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'A mentor can have exactly one batch; batch already exists'
    );
  }

  return prisma.batch.create({
    data: {
      mentorId: targetMentorId,
      name: payload.name,
      description: payload.description || null,
    },
  });
}

export async function getMyBatch(mentorUserId) {
  const mentor = await prisma.mentorProfile.findUnique({
    where: { userId: mentorUserId },
    include: {
      batch: {
        include: {
          _count: { select: { associations: { where: { status: 'ACTIVE' } } } },
        },
      },
    },
  });

  if (!mentor || !mentor.batch) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Batch not found for mentor');
  }

  return mentor.batch;
}

export async function listBatches({ page = 1, limit = 20, search }) {
  const where = search
    ? { name: { contains: search, mode: 'insensitive' } }
    : {};

  const [items, total] = await Promise.all([
    prisma.batch.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        mentor: {
          include: { user: { select: { id: true, fullName: true, email: true } } },
        },
        _count: { select: { associations: { where: { status: 'ACTIVE' } } } },
      },
    }),
    prisma.batch.count({ where }),
  ]);

  return { items, total, page, limit };
}

export async function updateBatch(actorUser, batchId, payload) {
  const batch = await prisma.batch.findUnique({
    where: { id: batchId },
    include: { mentor: true },
  });

  if (!batch) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  if (actorUser.role === ROLES.MENTOR && batch.mentor.userId !== actorUser.id) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
  }

  return prisma.batch.update({
    where: { id: batchId },
    data: {
      ...(payload.name !== undefined ? { name: payload.name } : {}),
      ...(payload.description !== undefined ? { description: payload.description } : {}),
      ...(payload.isActive !== undefined && actorUser.role === ROLES.ADMIN
        ? { isActive: payload.isActive }
        : {}),
    },
  });
}
