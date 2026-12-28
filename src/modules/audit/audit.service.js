import { prisma } from '../../config/prisma.js';

export async function recordAuditLog(
  { actorId = null, action, entityType, entityId = null, details = null },
  tx = prisma
) {
  return tx.auditLog.create({
    data: {
      actorId,
      action,
      entityType,
      entityId,
      details,
    },
  });
}

export async function recordAcademicActivity(
  { associationId, actorId = null, activityType, title, details = null, weekNumber = null, metadata = null },
  tx = prisma
) {
  return tx.academicActivityHistory.create({
    data: {
      associationId,
      actorId,
      activityType,
      title,
      details,
      weekNumber,
      metadata,
    },
  });
}

export async function listAuditLogs({ actorId, entityType, page = 1, limit = 20 }) {
  const where = {
    ...(actorId ? { actorId } : {}),
    ...(entityType ? { entityType } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        actor: { select: { id: true, email: true, fullName: true, role: true } },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return { items, total, page, limit };
}

export async function listAcademicActivityHistory({
  associationId,
  activityType,
  weekNumber,
  fromDate,
  toDate,
  page = 1,
  limit = 20,
}) {
  const where = {
    associationId,
    ...(activityType ? { activityType } : {}),
    ...(weekNumber !== undefined ? { weekNumber } : {}),
    ...(fromDate || toDate
      ? {
          occurredAt: {
            ...(fromDate ? { gte: new Date(fromDate) } : {}),
            ...(toDate ? { lte: new Date(toDate) } : {}),
          },
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.academicActivityHistory.findMany({
      where,
      orderBy: { occurredAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        actor: { select: { id: true, fullName: true, role: true } },
      },
    }),
    prisma.academicActivityHistory.count({ where }),
  ]);

  return { items, total, page, limit };
}
