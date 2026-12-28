import { prisma } from '../../config/prisma.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ROLES } from '../../constants/roles.js';
import { ApiError } from '../../utils/ApiError.js';
import { recordAcademicActivity, recordAuditLog } from '../audit/audit.service.js';

async function buildLimitedAcademicSummary(tx, associationId, handoffNotes) {
  const [activePath, tasks] = await Promise.all([
    tx.studentLearningPath.findFirst({
      where: { associationId, status: 'ACTIVE' },
      include: {
        phases: { orderBy: { sortOrder: 'asc' } },
      },
    }),
    tx.weeklyTask.findMany({
      where: { associationId, isDraft: false },
      select: { status: true },
    }),
  ]);

  const currentPhase =
    activePath?.phases.find((p) => p.status === 'IN_PROGRESS') ||
    activePath?.phases.find((p) => p.status === 'NOT_STARTED') ||
    activePath?.phases[activePath.phases.length - 1] ||
    null;

  const totalTasksCount = tasks.length;
  const completedTasksCount = tasks.filter((t) => t.status === 'COMPLETED').length;

  return {
    learningPathName: activePath?.name || null,
    currentPhaseName: currentPhase?.title || null,
    completionPercent: activePath?.progressPct ?? 0,
    completedTasksCount,
    totalTasksCount,
    mentorHandoffNotes: handoffNotes || null,
  };
}

export async function initiateTransfer(actorUser, payload) {
  const { sourceAssociationId, toMentorId, reason, handoffNotes } = payload;

  return prisma.$transaction(async (tx) => {
    const sourceAssociation = await tx.mentorStudentAssociation.findUnique({
      where: { id: sourceAssociationId },
      include: { mentor: true, student: true },
    });

    if (!sourceAssociation || sourceAssociation.status !== 'ACTIVE') {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Source association must exist and be ACTIVE to initiate a transfer'
      );
    }

    let transferType = 'MENTOR_TRANSFER';

    if (actorUser.role === ROLES.MENTOR) {
      if (sourceAssociation.mentor.userId !== actorUser.id) {
        throw new ApiError(HTTP_STATUS.FORBIDDEN, 'You can only transfer your own students');
      }
    } else if (actorUser.role === ROLES.ADMIN) {
      if (sourceAssociation.mentor.isActive) {
        throw new ApiError(
          HTTP_STATUS.FORBIDDEN,
          'Admin reassignment is permitted only for students of deactivated mentors'
        );
      }
      transferType = 'ADMIN_REASSIGNMENT';
    } else {
      throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
    }

    if (sourceAssociation.mentorId === toMentorId) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Cannot transfer a student to the same mentor');
    }

    const receivingMentor = await tx.mentorProfile.findUnique({
      where: { id: toMentorId },
      include: { batch: true, user: true },
    });

    if (
      !receivingMentor ||
      receivingMentor.approvalStatus !== 'APPROVED' ||
      !receivingMentor.isActive ||
      !receivingMentor.user.isActive ||
      !receivingMentor.batch
    ) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Receiving mentor must be approved, active, and have a batch'
      );
    }

    const alreadyAssociated = await tx.mentorStudentAssociation.findFirst({
      where: {
        mentorId: toMentorId,
        studentId: sourceAssociation.studentId,
        status: 'ACTIVE',
      },
    });
    if (alreadyAssociated) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        'Receiving mentor is already actively associated with this student'
      );
    }

    const pendingExists = await tx.studentTransferRequest.findFirst({
      where: { sourceAssociationId, status: 'PENDING' },
    });
    if (pendingExists) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        'A pending transfer request already exists for this association'
      );
    }

    const summaryData = await buildLimitedAcademicSummary(
      tx,
      sourceAssociationId,
      handoffNotes
    );

    const transferRequest = await tx.studentTransferRequest.create({
      data: {
        sourceAssociationId,
        studentId: sourceAssociation.studentId,
        fromMentorId: sourceAssociation.mentorId,
        toMentorId,
        initiatedById: actorUser.id,
        transferType,
        status: 'PENDING',
        reason,
        summary: {
          create: summaryData,
        },
      },
      include: { summary: true },
    });

    await recordAuditLog(
      {
        actorId: actorUser.id,
        action: 'TRANSFER_REQUEST_INITIATED',
        entityType: 'StudentTransferRequest',
        entityId: transferRequest.id,
        details: { sourceAssociationId, toMentorId, transferType },
      },
      tx
    );

    return transferRequest;
  });
}

export async function acceptTransfer(actorUser, transferId) {
  return prisma.$transaction(async (tx) => {
    const transfer = await tx.studentTransferRequest.findUnique({
      where: { id: transferId },
      include: {
        toMentor: { include: { batch: true, user: true } },
        sourceAssociation: true,
      },
    });

    if (!transfer) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Transfer request not found');
    }
    if (transfer.status !== 'PENDING') {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, `Transfer is already ${transfer.status}`);
    }
    if (transfer.toMentor.userId !== actorUser.id) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Only the receiving mentor can accept this transfer request'
      );
    }
    if (!transfer.toMentor.isActive || !transfer.toMentor.user.isActive || !transfer.toMentor.batch) {
      await tx.studentTransferRequest.update({
        where: { id: transferId },
        data: { status: 'CANCELLED', decidedAt: new Date() },
      });
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Receiving mentor is inactive; pending transfer has been cancelled'
      );
    }

    if (transfer.sourceAssociation.status !== 'ACTIVE') {
      throw new ApiError(HTTP_STATUS.CONFLICT, 'Source association is no longer active');
    }

    const duplicateActive = await tx.mentorStudentAssociation.findFirst({
      where: {
        mentorId: transfer.toMentorId,
        studentId: transfer.studentId,
        status: 'ACTIVE',
      },
    });
    if (duplicateActive) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        'Receiving mentor already has an active association with this student'
      );
    }

    await tx.mentorStudentAssociation.update({
      where: { id: transfer.sourceAssociationId },
      data: {
        status: 'TRANSFERRED',
        endedAt: new Date(),
      },
    });

    await tx.studentLearningPath.updateMany({
      where: { associationId: transfer.sourceAssociationId, status: 'ACTIVE' },
      data: { status: 'ARCHIVED', archivedAt: new Date() },
    });

    const newAssociation = await tx.mentorStudentAssociation.create({
      data: {
        mentorId: transfer.toMentorId,
        studentId: transfer.studentId,
        batchId: transfer.toMentor.batch.id,
        status: 'ACTIVE',
      },
    });

    const updatedTransfer = await tx.studentTransferRequest.update({
      where: { id: transferId },
      data: {
        status: 'ACCEPTED',
        targetAssociationId: newAssociation.id,
        decidedById: actorUser.id,
        decidedAt: new Date(),
      },
      include: { summary: true },
    });

    await recordAcademicActivity(
      {
        associationId: transfer.sourceAssociationId,
        actorId: actorUser.id,
        activityType: 'STUDENT_TRANSFERRED',
        title: 'Student Transferred to Receiving Mentor',
        details: 'Historical academic records preserved on source association.',
      },
      tx
    );

    await recordAcademicActivity(
      {
        associationId: newAssociation.id,
        actorId: actorUser.id,
        activityType: 'STUDENT_TRANSFERRED',
        title: 'Student Accepted via Transfer',
        details: 'New independent mentorship association created; awaiting new learning path.',
      },
      tx
    );

    await recordAuditLog(
      {
        actorId: actorUser.id,
        action: 'TRANSFER_REQUEST_ACCEPTED',
        entityType: 'StudentTransferRequest',
        entityId: transferId,
        details: { newAssociationId: newAssociation.id },
      },
      tx
    );

    return { transfer: updatedTransfer, newAssociation };
  });
}

export async function rejectTransfer(actorUser, transferId, rejectionReason) {
  return prisma.$transaction(async (tx) => {
    const transfer = await tx.studentTransferRequest.findUnique({
      where: { id: transferId },
      include: { toMentor: true },
    });

    if (!transfer) throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Transfer request not found');
    if (transfer.status !== 'PENDING') {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, `Transfer is already ${transfer.status}`);
    }
    if (transfer.toMentor.userId !== actorUser.id) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Only the receiving mentor can reject this transfer request'
      );
    }

    const updated = await tx.studentTransferRequest.update({
      where: { id: transferId },
      data: {
        status: 'REJECTED',
        rejectionReason,
        decidedById: actorUser.id,
        decidedAt: new Date(),
      },
    });

    await recordAuditLog(
      {
        actorId: actorUser.id,
        action: 'TRANSFER_REQUEST_REJECTED',
        entityType: 'StudentTransferRequest',
        entityId: transferId,
        details: { rejectionReason },
      },
      tx
    );

    return updated;
  });
}

export async function cancelTransfer(actorUser, transferId) {
  return prisma.$transaction(async (tx) => {
    const transfer = await tx.studentTransferRequest.findUnique({
      where: { id: transferId },
    });

    if (!transfer) throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Transfer request not found');
    if (transfer.status !== 'PENDING') {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, `Transfer is already ${transfer.status}`);
    }
    if (transfer.initiatedById !== actorUser.id && actorUser.role !== ROLES.ADMIN) {
      throw new ApiError(HTTP_STATUS.FORBIDDEN, 'Only the initiator can cancel a pending transfer');
    }

    const updated = await tx.studentTransferRequest.update({
      where: { id: transferId },
      data: {
        status: 'CANCELLED',
        decidedById: actorUser.id,
        decidedAt: new Date(),
      },
    });

    await recordAuditLog(
      {
        actorId: actorUser.id,
        action: 'TRANSFER_REQUEST_CANCELLED',
        entityType: 'StudentTransferRequest',
        entityId: transferId,
      },
      tx
    );

    return updated;
  });
}

export async function listTransfers({ actorUser, status, direction = 'all', page = 1, limit = 20 }) {
  let scopeWhere = {};

  if (actorUser.role === ROLES.MENTOR) {
    const mentor = await prisma.mentorProfile.findUnique({ where: { userId: actorUser.id } });
    if (!mentor) throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);

    if (direction === 'incoming') {
      scopeWhere = { toMentorId: mentor.id };
    } else if (direction === 'outgoing') {
      scopeWhere = { fromMentorId: mentor.id };
    } else {
      scopeWhere = { OR: [{ fromMentorId: mentor.id }, { toMentorId: mentor.id }] };
    }
  }

  const where = {
    ...scopeWhere,
    ...(status ? { status } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.studentTransferRequest.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { requestedAt: 'desc' },
      include: {
        summary: true,
        student: { include: { user: { select: { id: true, fullName: true, email: true } } } },
        fromMentor: { include: { user: { select: { id: true, fullName: true } } } },
        toMentor: { include: { user: { select: { id: true, fullName: true } } } },
      },
    }),
    prisma.studentTransferRequest.count({ where }),
  ]);

  return { items, total, page, limit };
}
