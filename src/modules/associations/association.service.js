import { prisma } from '../../config/prisma.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ROLES } from '../../constants/roles.js';
import { ApiError } from '../../utils/ApiError.js';
import { recordAuditLog } from '../audit/audit.service.js';

export async function assertAssociationAccess(
  actorUser,
  associationId,
  { requireActive = false, allowStudent = true, allowAdmin = true } = {}
) {
  const association = await prisma.mentorStudentAssociation.findUnique({
    where: { id: associationId },
    include: {
      mentor: { include: { user: { select: { id: true, fullName: true, email: true } } } },
      student: { include: { user: { select: { id: true, fullName: true, email: true } } } },
      batch: true,
    },
  });

  if (!association) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Mentor-student association not found');
  }

  if (requireActive && association.status !== 'ACTIVE') {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      `Operation requires an ACTIVE association (current: ${association.status})`
    );
  }

  if (actorUser.role === ROLES.ADMIN) {
    if (!allowAdmin) throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
    return association;
  }

  if (actorUser.role === ROLES.MENTOR) {
    if (association.mentor.userId !== actorUser.id) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'You do not have access to another mentor’s student records'
      );
    }
    return association;
  }

  if (actorUser.role === ROLES.STUDENT) {
    if (!allowStudent || association.student.userId !== actorUser.id) {
      throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
    }
    return association;
  }

  throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
}

export async function listAssociations({ actorUser, status, page = 1, limit = 20 }) {
  let scopeWhere = {};

  if (actorUser.role === ROLES.MENTOR) {
    const mentor = await prisma.mentorProfile.findUnique({ where: { userId: actorUser.id } });
    if (!mentor) throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
    scopeWhere = { mentorId: mentor.id };
  } else if (actorUser.role === ROLES.STUDENT) {
    const student = await prisma.studentProfile.findUnique({ where: { userId: actorUser.id } });
    if (!student) throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
    scopeWhere = { studentId: student.id };
  }

  const where = {
    ...scopeWhere,
    ...(status ? { status } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.mentorStudentAssociation.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { associatedAt: 'desc' },
      include: {
        batch: { select: { id: true, name: true } },
        mentor: {
          select: {
            id: true,
            employeeId: true,
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
        student: {
          select: {
            id: true,
            college: true,
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
    }),
    prisma.mentorStudentAssociation.count({ where }),
  ]);

  return { items, total, page, limit };
}

export async function createAssociationByAdmin(adminUserId, { mentorId, studentId }) {
  const [mentor, student, existingActive] = await Promise.all([
    prisma.mentorProfile.findUnique({ where: { id: mentorId }, include: { batch: true } }),
    prisma.studentProfile.findUnique({ where: { id: studentId } }),
    prisma.mentorStudentAssociation.findFirst({
      where: { mentorId, studentId, status: 'ACTIVE' },
    }),
  ]);

  if (!mentor || mentor.approvalStatus !== 'APPROVED' || !mentor.isActive || !mentor.batch) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Target mentor must be approved, active, and have a batch');
  }
  if (!student) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Student profile not found');
  }
  if (existingActive) {
    throw new ApiError(HTTP_STATUS.CONFLICT, 'Student is already actively associated with this mentor');
  }

  return prisma.$transaction(async (tx) => {
    const association = await tx.mentorStudentAssociation.create({
      data: {
        mentorId,
        studentId,
        batchId: mentor.batch.id,
        status: 'ACTIVE',
      },
    });

    await recordAuditLog(
      {
        actorId: adminUserId,
        action: 'ASSOCIATION_CREATED',
        entityType: 'MentorStudentAssociation',
        entityId: association.id,
        details: { mentorId, studentId },
      },
      tx
    );

    return association;
  });
}
