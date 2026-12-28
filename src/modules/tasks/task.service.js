import { prisma } from '../../config/prisma.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ROLES } from '../../constants/roles.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertAssociationAccess } from '../associations/association.service.js';
import { recordAcademicActivity } from '../audit/audit.service.js';

export async function createWeeklyTasks(actorUser, payload) {
  const created = [];

  for (const associationId of payload.associationIds) {
    await assertAssociationAccess(actorUser, associationId, {
      requireActive: true,
      allowStudent: false,
      allowAdmin: false,
    });

    const task = await prisma.$transaction(async (tx) => {
      let resolvedPathId = payload.studentPathId || null;
      if (!resolvedPathId) {
        const activePath = await tx.studentLearningPath.findFirst({
          where: { associationId, status: 'ACTIVE' },
          select: { id: true },
        });
        resolvedPathId = activePath?.id || null;
      }

      const newTask = await tx.weeklyTask.create({
        data: {
          associationId,
          studentPathId: resolvedPathId,
          phaseId: payload.phaseId || null,
          title: payload.title,
          description: payload.description,
          weekNumber: payload.weekNumber,
          difficulty: payload.difficulty,
          assignedDate: new Date(payload.assignedDate),
          dueDate: new Date(payload.dueDate),
          submissionType: payload.submissionType,
          instructions: payload.instructions || null,
          referenceLinks: payload.referenceLinks || null,
          isDraft: payload.isDraft,
          status: 'NOT_STARTED',
        },
      });

      if (!payload.isDraft) {
        await recordAcademicActivity(
          {
            associationId,
            actorId: actorUser.id,
            activityType: 'TASK_ASSIGNED',
            title: `Task Assigned — ${payload.title}`,
            weekNumber: payload.weekNumber,
          },
          tx
        );
      }

      return newTask;
    });

    created.push(task);
  }

  return created;
}

export async function listWeeklyTasks({ actorUser, associationId, weekNumber, status, search, page = 1, limit = 20 }) {
  if (associationId) {
    await assertAssociationAccess(actorUser, associationId, {
      allowStudent: true,
      allowAdmin: true,
    });
  }

  let scopeWhere = {};
  if (actorUser.role === ROLES.MENTOR) {
    const mentor = await prisma.mentorProfile.findUnique({ where: { userId: actorUser.id } });
    if (!mentor) throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
    scopeWhere = { association: { mentorId: mentor.id } };
  } else if (actorUser.role === ROLES.STUDENT) {
    const student = await prisma.studentProfile.findUnique({ where: { userId: actorUser.id } });
    if (!student) throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
    scopeWhere = { association: { studentId: student.id }, isDraft: false };
  }

  const where = {
    ...scopeWhere,
    ...(associationId ? { associationId } : {}),
    ...(weekNumber !== undefined ? { weekNumber } : {}),
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            {
              association: {
                student: {
                  user: { fullName: { contains: search, mode: 'insensitive' } },
                },
              },
            },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.weeklyTask.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: [{ weekNumber: 'asc' }, { dueDate: 'asc' }],
      include: {
        association: {
          include: {
            student: { include: { user: { select: { id: true, fullName: true, email: true } } } },
          },
        },
        submission: { select: { id: true, currentVersion: true, status: true, submittedAt: true } },
      },
    }),
    prisma.weeklyTask.count({ where }),
  ]);

  return { items, total, page, limit };
}

export async function getWeeklyTaskById(actorUser, taskId) {
  const task = await prisma.weeklyTask.findUnique({
    where: { id: taskId },
    include: {
      submission: {
        include: {
          versions: { orderBy: { versionNumber: 'desc' } },
          evaluations: { orderBy: { evaluatedAt: 'desc' } },
        },
      },
    },
  });

  if (!task) throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);

  await assertAssociationAccess(actorUser, task.associationId, {
    allowStudent: true,
    allowAdmin: true,
  });

  return task;
}

export async function updateWeeklyTask(actorUser, taskId, payload) {
  const existing = await getWeeklyTaskById(actorUser, taskId);

  if (actorUser.role === ROLES.STUDENT) {
    if (!payload.status || !['IN_PROGRESS'].includes(payload.status)) {
      throw new ApiError(HTTP_STATUS.FORBIDDEN, 'Students may only mark tasks IN_PROGRESS');
    }
    return prisma.weeklyTask.update({
      where: { id: taskId },
      data: { status: payload.status },
    });
  }

  await assertAssociationAccess(actorUser, existing.associationId, {
    requireActive: true,
    allowStudent: false,
    allowAdmin: false,
  });

  const nextDue = payload.dueDate ? new Date(payload.dueDate) : null;
  const dueDateChanged =
    nextDue && nextDue.getTime() !== new Date(existing.dueDate).getTime();

  return prisma.$transaction(async (tx) => {
    const updated = await tx.weeklyTask.update({
      where: { id: taskId },
      data: {
        ...(payload.title !== undefined ? { title: payload.title } : {}),
        ...(payload.description !== undefined ? { description: payload.description } : {}),
        ...(payload.weekNumber !== undefined ? { weekNumber: payload.weekNumber } : {}),
        ...(payload.difficulty !== undefined ? { difficulty: payload.difficulty } : {}),
        ...(nextDue ? { dueDate: nextDue } : {}),
        ...(payload.submissionType !== undefined ? { submissionType: payload.submissionType } : {}),
        ...(payload.instructions !== undefined ? { instructions: payload.instructions } : {}),
        ...(payload.referenceLinks !== undefined ? { referenceLinks: payload.referenceLinks } : {}),
        ...(payload.status !== undefined ? { status: payload.status } : {}),
        ...(payload.isDraft !== undefined ? { isDraft: payload.isDraft } : {}),
      },
    });

    if (dueDateChanged) {
      await recordAcademicActivity(
        {
          associationId: existing.associationId,
          actorId: actorUser.id,
          activityType: 'DUE_DATE_CHANGED',
          title: `Due Date Updated — ${updated.title}`,
          details: `Due date updated to ${nextDue.toISOString().slice(0, 10)}.`,
          weekNumber: updated.weekNumber,
        },
        tx
      );
    }

    return updated;
  });
}
