import { prisma } from '../../config/prisma.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ROLES } from '../../constants/roles.js';
import { ApiError } from '../../utils/ApiError.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { recordSecurityEvent } from '../security/security.service.js';

async function deactivateMentorInternal(tx, mentor, actorUserId, reasonLabel) {
  await tx.mentorProfile.update({
    where: { id: mentor.id },
    data: { isActive: false },
  });

  await tx.user.update({
    where: { id: mentor.userId },
    data: { isActive: false },
  });

  if (mentor.batch) {
    await tx.batch.update({
      where: { id: mentor.batch.id },
      data: { isActive: false },
    });
  }

  await tx.studentTransferRequest.updateMany({
    where: { toMentorId: mentor.id, status: 'PENDING' },
    data: { status: 'CANCELLED', decidedAt: new Date() },
  });

  await recordSecurityEvent(
    {
      userId: mentor.userId,
      eventType: 'ACCOUNT_STATUS_CHANGED',
      metadata: { isActive: false, reason: reasonLabel },
    },
    tx
  );

  await recordAuditLog(
    {
      actorId: actorUserId,
      action: 'MENTOR_DEACTIVATED',
      entityType: 'MentorProfile',
      entityId: mentor.id,
      details: { reason: reasonLabel },
    },
    tx
  );
}

export async function requestDeactivation(mentorUserId, reason) {
  const mentor = await prisma.mentorProfile.findUnique({ where: { userId: mentorUserId } });
  if (!mentor || !mentor.isActive) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Only active mentors can request deactivation');
  }

  const pending = await prisma.mentorDeactivationRequest.findFirst({
    where: { mentorId: mentor.id, status: 'PENDING' },
  });
  if (pending) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'You already have a pending deactivation request'
    );
  }

  return prisma.mentorDeactivationRequest.create({
    data: {
      mentorId: mentor.id,
      reason,
      status: 'PENDING',
    },
  });
}

export async function withdrawDeactivationRequest(mentorUserId, requestId) {
  const mentor = await prisma.mentorProfile.findUnique({ where: { userId: mentorUserId } });
  const reqRecord = await prisma.mentorDeactivationRequest.findUnique({
    where: { id: requestId },
  });

  if (!reqRecord) throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  if (!mentor || reqRecord.mentorId !== mentor.id) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
  }
  if (reqRecord.status !== 'PENDING') {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      `Cannot withdraw request in ${reqRecord.status} status`
    );
  }

  return prisma.mentorDeactivationRequest.update({
    where: { id: requestId },
    data: { status: 'WITHDRAWN', decidedAt: new Date() },
  });
}

export async function decideDeactivationRequest(adminUserId, requestId, { decision, adminNotes }) {
  return prisma.$transaction(async (tx) => {
    const reqRecord = await tx.mentorDeactivationRequest.findUnique({
      where: { id: requestId },
      include: { mentor: { include: { batch: true } } },
    });

    if (!reqRecord) throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
    if (reqRecord.status !== 'PENDING') {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        `Deactivation request is already ${reqRecord.status}`
      );
    }

    const updated = await tx.mentorDeactivationRequest.update({
      where: { id: requestId },
      data: {
        status: decision,
        reviewedById: adminUserId,
        adminNotes: adminNotes || null,
        decidedAt: new Date(),
      },
    });

    if (decision === 'APPROVED') {
      await deactivateMentorInternal(tx, reqRecord.mentor, adminUserId, reqRecord.reason);
    }

    return updated;
  });
}

export async function directUpdateMentorStatus(adminUserId, mentorId, { isActive, adminNotes }) {
  return prisma.$transaction(async (tx) => {
    const mentor = await tx.mentorProfile.findUnique({
      where: { id: mentorId },
      include: { batch: true },
    });
    if (!mentor) throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);

    if (!isActive) {
      await tx.mentorDeactivationRequest.updateMany({
        where: { mentorId: mentor.id, status: 'PENDING' },
        data: {
          status: 'CANCELLED',
          reviewedById: adminUserId,
          adminNotes: 'Cancelled due to direct administrator deactivation',
          decidedAt: new Date(),
        },
      });

      await deactivateMentorInternal(tx, mentor, adminUserId, adminNotes || 'Direct admin deactivation');
    } else {
      await tx.mentorProfile.update({
        where: { id: mentor.id },
        data: { isActive: true },
      });
      await tx.user.update({
        where: { id: mentor.userId },
        data: { isActive: true },
      });
      if (mentor.batch) {
        await tx.batch.update({
          where: { id: mentor.batch.id },
          data: { isActive: true },
        });
      }

      await recordAuditLog(
        {
          actorId: adminUserId,
          action: 'MENTOR_REACTIVATED',
          entityType: 'MentorProfile',
          entityId: mentor.id,
          details: { adminNotes },
        },
        tx
      );
    }

    return tx.mentorProfile.findUnique({
      where: { id: mentorId },
      include: { user: { select: { id: true, fullName: true, email: true, isActive: true } } },
    });
  });
}

export async function listDeactivationRequests({ actorUser, status, page = 1, limit = 20 }) {
  let scopeWhere = {};
  if (actorUser.role === ROLES.MENTOR) {
    const mentor = await prisma.mentorProfile.findUnique({ where: { userId: actorUser.id } });
    if (!mentor) throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
    scopeWhere = { mentorId: mentor.id };
  }

  const where = {
    ...scopeWhere,
    ...(status ? { status } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.mentorDeactivationRequest.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { requestedAt: 'desc' },
      include: {
        mentor: { include: { user: { select: { id: true, fullName: true, email: true } } } },
        reviewedBy: { select: { id: true, fullName: true } },
      },
    }),
    prisma.mentorDeactivationRequest.count({ where }),
  ]);

  return { items, total, page, limit };
}

export async function listAffectedStudents(mentorId) {
  const mentor = await prisma.mentorProfile.findUnique({ where: { id: mentorId } });
  if (!mentor) throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);

  return prisma.mentorStudentAssociation.findMany({
    where: { mentorId, status: 'ACTIVE' },
    include: {
      student: {
        include: { user: { select: { id: true, fullName: true, email: true } } },
      },
    },
  });
}
