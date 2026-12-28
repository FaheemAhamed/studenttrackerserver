import { prisma } from '../../config/prisma.js';
import { uploadBufferToCloudinary } from '../../config/cloudinary.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertAssociationAccess } from '../associations/association.service.js';
import { recordAcademicActivity } from '../audit/audit.service.js';

export async function submitTaskWork(actorUser, taskId, payload, file = null) {
  const task = await prisma.weeklyTask.findUnique({
    where: { id: taskId },
    include: { submission: true },
  });

  if (!task || task.isDraft) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Weekly task not found');
  }

  await assertAssociationAccess(actorUser, task.associationId, {
    requireActive: true,
    allowStudent: true,
    allowAdmin: false,
  });

  if (task.status === 'COMPLETED') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Task is already completed');
  }

  let fileUpload = null;
  if (file) {
    fileUpload = await uploadBufferToCloudinary(file.buffer, {
      folder: 'edvance/submissions',
      resourceType: 'auto',
    });
  }

  if (!payload.summary && !payload.repoUrl && !payload.externalUrl && !fileUpload) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Submission must include a summary, repository URL, external link, or uploaded file'
    );
  }

  return prisma.$transaction(async (tx) => {
    let submission = task.submission;
    let nextVersion = 1;

    if (!submission) {
      submission = await tx.taskSubmission.create({
        data: {
          taskId: task.id,
          currentVersion: 1,
          status: 'PENDING_REVIEW',
        },
      });
    } else {
      nextVersion = submission.currentVersion + 1;
      submission = await tx.taskSubmission.update({
        where: { id: submission.id },
        data: {
          currentVersion: nextVersion,
          status: 'PENDING_REVIEW',
          submittedAt: new Date(),
        },
      });
    }

    const version = await tx.submissionVersion.create({
      data: {
        submissionId: submission.id,
        versionNumber: nextVersion,
        summary: payload.summary || null,
        repoUrl: payload.repoUrl || null,
        externalUrl: payload.externalUrl || null,
        fileUrl: fileUpload?.secure_url || null,
        filePublicId: fileUpload?.public_id || null,
        fileName: file?.originalname || null,
        studentNotes: payload.studentNotes || null,
      },
    });

    await tx.weeklyTask.update({
      where: { id: task.id },
      data: { status: 'PENDING_REVIEW' },
    });

    await recordAcademicActivity(
      {
        associationId: task.associationId,
        actorId: actorUser.id,
        activityType: 'TASK_SUBMITTED',
        title: `Task Submitted (Version ${nextVersion}) — ${task.title}`,
        details: payload.summary || 'Student submitted work for review.',
        weekNumber: task.weekNumber,
      },
      tx
    );

    return { submission, version };
  });
}

export async function getSubmissionById(actorUser, submissionId) {
  const submission = await prisma.taskSubmission.findUnique({
    where: { id: submissionId },
    include: {
      task: {
        include: {
          association: {
            include: {
              student: { include: { user: { select: { id: true, fullName: true, email: true } } } },
              mentor: { include: { user: { select: { id: true, fullName: true } } } },
            },
          },
        },
      },
      versions: { orderBy: { versionNumber: 'desc' } },
      evaluations: {
        orderBy: { evaluatedAt: 'desc' },
        include: {
          mentor: { include: { user: { select: { id: true, fullName: true } } } },
        },
      },
    },
  });

  if (!submission) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  await assertAssociationAccess(actorUser, submission.task.associationId, {
    allowStudent: true,
    allowAdmin: true,
  });

  return submission;
}
