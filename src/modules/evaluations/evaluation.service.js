import { prisma } from '../../config/prisma.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertAssociationAccess } from '../associations/association.service.js';
import { recordAcademicActivity } from '../audit/audit.service.js';

export async function evaluateSubmission(actorUser, submissionId, { decision, feedback, notes }) {
  const submission = await prisma.taskSubmission.findUnique({
    where: { id: submissionId },
    include: { task: true },
  });

  if (!submission) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  const association = await assertAssociationAccess(actorUser, submission.task.associationId, {
    requireActive: true,
    allowStudent: false,
    allowAdmin: false,
  });

  const nextStatus = decision === 'APPROVED' ? 'COMPLETED' : 'NEEDS_REVISION';

  return prisma.$transaction(async (tx) => {
    const evaluation = await tx.taskEvaluation.create({
      data: {
        submissionId: submission.id,
        mentorId: association.mentorId,
        versionNumber: submission.currentVersion,
        decision,
        feedback: feedback || null,
        notes: notes || null,
      },
    });

    const updatedSubmission = await tx.taskSubmission.update({
      where: { id: submission.id },
      data: { status: nextStatus },
    });

    await tx.weeklyTask.update({
      where: { id: submission.taskId },
      data: {
        status: nextStatus,
        completedAt: decision === 'APPROVED' ? new Date() : null,
      },
    });

    await recordAcademicActivity(
      {
        associationId: submission.task.associationId,
        actorId: actorUser.id,
        activityType: decision === 'APPROVED' ? 'TASK_COMPLETED' : 'REVISION_REQUESTED',
        title:
          decision === 'APPROVED'
            ? `Task Completion Approved — ${submission.task.title}`
            : `Revision Requested — ${submission.task.title}`,
        details: feedback || notes || null,
        weekNumber: submission.task.weekNumber,
      },
      tx
    );

    return { evaluation, submission: updatedSubmission };
  });
}
