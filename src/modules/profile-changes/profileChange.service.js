import { prisma } from '../../config/prisma.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ROLES } from '../../constants/roles.js';
import { ApiError } from '../../utils/ApiError.js';
import { recordAuditLog } from '../audit/audit.service.js';

export async function createProfileChangeRequest(studentUserId, payload) {
  const student = await prisma.studentProfile.findUnique({ where: { userId: studentUserId } });
  if (!student) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  return prisma.studentProfileChangeRequest.create({
    data: {
      studentId: student.id,
      requestedCollege: payload.requestedCollege ?? null,
      requestedDegree: payload.requestedDegree ?? null,
      requestedBranch: payload.requestedBranch ?? null,
      requestedGradYear: payload.requestedGradYear ?? null,
      reason: payload.reason || null,
      status: 'PENDING',
    },
  });
}

export async function decideProfileChangeRequest(
  mentorUserId,
  requestId,
  { decision, decisionComment }
) {
  const mentor = await prisma.mentorProfile.findUnique({ where: { userId: mentorUserId } });
  if (!mentor || mentor.approvalStatus !== 'APPROVED' || !mentor.isActive) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, 'Active approved mentor profile required');
  }

  return prisma.$transaction(async (tx) => {
    const reqRecord = await tx.studentProfileChangeRequest.findUnique({
      where: { id: requestId },
      include: { student: true },
    });

    if (!reqRecord) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Profile change request not found');
    }

    const activeAssoc = await tx.mentorStudentAssociation.findFirst({
      where: {
        mentorId: mentor.id,
        studentId: reqRecord.studentId,
        status: 'ACTIVE',
      },
    });

    if (!activeAssoc) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Only a currently associated active mentor can review this student’s profile change'
      );
    }

    if (reqRecord.status !== 'PENDING') {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        `Profile change request has already been decided (${reqRecord.status}); first decision is final`
      );
    }

    const updatedRequest = await tx.studentProfileChangeRequest.update({
      where: { id: requestId },
      data: {
        status: decision,
        decidedById: mentorUserId,
        decisionComment: decisionComment || null,
        decidedAt: new Date(),
      },
    });

    if (decision === 'APPROVED') {
      const previousData = {
        college: reqRecord.student.college,
        degree: reqRecord.student.degree,
        branch: reqRecord.student.branch,
        graduationYear: reqRecord.student.graduationYear,
      };

      const nextData = {
        ...(reqRecord.requestedCollege !== null ? { college: reqRecord.requestedCollege } : {}),
        ...(reqRecord.requestedDegree !== null ? { degree: reqRecord.requestedDegree } : {}),
        ...(reqRecord.requestedBranch !== null ? { branch: reqRecord.requestedBranch } : {}),
        ...(reqRecord.requestedGradYear !== null
          ? { graduationYear: reqRecord.requestedGradYear }
          : {}),
      };

      await tx.studentProfile.update({
        where: { id: reqRecord.studentId },
        data: nextData,
      });

      await tx.studentProfileHistory.create({
        data: {
          studentId: reqRecord.studentId,
          changedById: mentorUserId,
          changeType: 'INSTITUTIONAL_UPDATE_APPROVED',
          previousData,
          newData: nextData,
        },
      });
    }

    await recordAuditLog(
      {
        actorId: mentorUserId,
        action: `PROFILE_CHANGE_${decision}`,
        entityType: 'StudentProfileChangeRequest',
        entityId: requestId,
        details: { studentId: reqRecord.studentId },
      },
      tx
    );

    return updatedRequest;
  });
}

export async function listProfileChangeRequests({ actorUser, status, page = 1, limit = 20 }) {
  let scopeWhere = {};

  if (actorUser.role === ROLES.STUDENT) {
    const student = await prisma.studentProfile.findUnique({ where: { userId: actorUser.id } });
    if (!student) throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
    scopeWhere = { studentId: student.id };
  } else if (actorUser.role === ROLES.MENTOR) {
    const mentor = await prisma.mentorProfile.findUnique({ where: { userId: actorUser.id } });
    if (!mentor) throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
    scopeWhere = {
      student: {
        associations: {
          some: { mentorId: mentor.id, status: 'ACTIVE' },
        },
      },
    };
  }

  const where = {
    ...scopeWhere,
    ...(status ? { status } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.studentProfileChangeRequest.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { requestedAt: 'desc' },
      include: {
        student: { include: { user: { select: { id: true, fullName: true, email: true } } } },
        decidedBy: { select: { id: true, fullName: true, role: true } },
      },
    }),
    prisma.studentProfileChangeRequest.count({ where }),
  ]);

  return { items, total, page, limit };
}
