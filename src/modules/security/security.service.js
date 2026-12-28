import { prisma } from '../../config/prisma.js';

export async function recordSecurityEvent(
  { userId = null, eventType, ipAddress = null, userAgent = null, metadata = null },
  tx = prisma
) {
  return tx.securityEvent.create({
    data: {
      userId,
      eventType,
      ipAddress,
      userAgent,
      metadata,
    },
  });
}

export async function listSecurityEvents({ userId, eventType, page = 1, limit = 20 }) {
  const where = {
    ...(userId ? { userId } : {}),
    ...(eventType ? { eventType } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.securityEvent.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        user: { select: { id: true, email: true, fullName: true, role: true } },
      },
    }),
    prisma.securityEvent.count({ where }),
  ]);

  return { items, total, page, limit };
}
