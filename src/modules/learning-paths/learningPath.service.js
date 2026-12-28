import { prisma } from '../../config/prisma.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertAssociationAccess } from '../associations/association.service.js';
import { recordAcademicActivity, recordAuditLog } from '../audit/audit.service.js';

async function getMentorProfile(userId, tx = prisma) {
  const mentor = await tx.mentorProfile.findUnique({ where: { userId } });
  if (!mentor || mentor.approvalStatus !== 'APPROVED' || !mentor.isActive) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, 'Active approved mentor profile required');
  }
  return mentor;
}

export async function createTemplate(mentorUserId, payload) {
  const mentor = await getMentorProfile(mentorUserId);

  return prisma.$transaction(async (tx) => {
    const template = await tx.learningPathTemplate.create({
      data: {
        mentorId: mentor.id,
        name: payload.name,
        domain: payload.domain,
        difficulty: payload.difficulty,
        estimatedDuration: payload.estimatedDuration,
        description: payload.description || null,
        learningObjectives: payload.learningObjectives || null,
        status: payload.status,
        phases: {
          create: payload.phases.map((ph, pIdx) => ({
            title: ph.title,
            estimatedDuration: ph.estimatedDuration || null,
            sortOrder: pIdx + 1,
            topics: {
              create: (ph.topics || []).map((tp, tIdx) => ({
                title: tp.title,
                subtopics: tp.subtopics || null,
                resourceLabel: tp.resourceLabel || null,
                resourceUrl: tp.resourceUrl || null,
                estimatedHrs: tp.estimatedHrs || null,
                sortOrder: tIdx + 1,
              })),
            },
          })),
        },
      },
      include: {
        phases: {
          orderBy: { sortOrder: 'asc' },
          include: { topics: { orderBy: { sortOrder: 'asc' } } },
        },
      },
    });

    await recordAuditLog(
      {
        actorId: mentorUserId,
        action: 'LEARNING_PATH_TEMPLATE_CREATED',
        entityType: 'LearningPathTemplate',
        entityId: template.id,
      },
      tx
    );

    return template;
  });
}

export async function listTemplates(mentorUserId, { page = 1, limit = 20, search, domain, difficulty, status }) {
  const mentor = await getMentorProfile(mentorUserId);

  const where = {
    mentorId: mentor.id,
    ...(domain ? { domain } : {}),
    ...(difficulty ? { difficulty } : {}),
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { domain: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.learningPathTemplate.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: { select: { phases: true, studentPaths: true } },
      },
    }),
    prisma.learningPathTemplate.count({ where }),
  ]);

  return { items, total, page, limit };
}

export async function getTemplateById(mentorUserId, templateId) {
  const mentor = await getMentorProfile(mentorUserId);
  const template = await prisma.learningPathTemplate.findUnique({
    where: { id: templateId },
    include: {
      phases: {
        orderBy: { sortOrder: 'asc' },
        include: { topics: { orderBy: { sortOrder: 'asc' } } },
      },
    },
  });

  if (!template) throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  if (template.mentorId !== mentor.id) throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
  return template;
}

export async function updateTemplate(mentorUserId, templateId, payload) {
  const existing = await getTemplateById(mentorUserId, templateId);

  return prisma.$transaction(async (tx) => {
    if (payload.phases) {
      await tx.templatePhase.deleteMany({ where: { templateId: existing.id } });
    }

    return tx.learningPathTemplate.update({
      where: { id: existing.id },
      data: {
        ...(payload.name !== undefined ? { name: payload.name } : {}),
        ...(payload.domain !== undefined ? { domain: payload.domain } : {}),
        ...(payload.difficulty !== undefined ? { difficulty: payload.difficulty } : {}),
        ...(payload.estimatedDuration !== undefined
          ? { estimatedDuration: payload.estimatedDuration }
          : {}),
        ...(payload.description !== undefined ? { description: payload.description } : {}),
        ...(payload.learningObjectives !== undefined
          ? { learningObjectives: payload.learningObjectives }
          : {}),
        ...(payload.status !== undefined ? { status: payload.status } : {}),
        ...(payload.phases
          ? {
              phases: {
                create: payload.phases.map((ph, pIdx) => ({
                  title: ph.title,
                  estimatedDuration: ph.estimatedDuration || null,
                  sortOrder: pIdx + 1,
                  topics: {
                    create: (ph.topics || []).map((tp, tIdx) => ({
                      title: tp.title,
                      subtopics: tp.subtopics || null,
                      resourceLabel: tp.resourceLabel || null,
                      resourceUrl: tp.resourceUrl || null,
                      estimatedHrs: tp.estimatedHrs || null,
                      sortOrder: tIdx + 1,
                    })),
                  },
                })),
              },
            }
          : {}),
      },
      include: {
        phases: {
          orderBy: { sortOrder: 'asc' },
          include: { topics: { orderBy: { sortOrder: 'asc' } } },
        },
      },
    });
  });
}

export async function duplicateTemplate(mentorUserId, templateId) {
  const source = await getTemplateById(mentorUserId, templateId);

  return prisma.learningPathTemplate.create({
    data: {
      mentorId: source.mentorId,
      name: `${source.name} (Copy)`,
      domain: source.domain,
      difficulty: source.difficulty,
      estimatedDuration: source.estimatedDuration,
      description: source.description,
      learningObjectives: source.learningObjectives,
      status: 'INACTIVE',
      phases: {
        create: source.phases.map((ph) => ({
          title: ph.title,
          estimatedDuration: ph.estimatedDuration,
          sortOrder: ph.sortOrder,
          topics: {
            create: ph.topics.map((tp) => ({
              title: tp.title,
              subtopics: tp.subtopics,
              resourceLabel: tp.resourceLabel,
              resourceUrl: tp.resourceUrl,
              estimatedHrs: tp.estimatedHrs,
              sortOrder: tp.sortOrder,
            })),
          },
        })),
      },
    },
    include: {
      phases: {
        orderBy: { sortOrder: 'asc' },
        include: { topics: { orderBy: { sortOrder: 'asc' } } },
      },
    },
  });
}

export async function assignTemplateToStudents(actorUser, templateId, assignments) {
  const template = await getTemplateById(actorUser.id, templateId);
  if (template.status !== 'ACTIVE') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Only ACTIVE learning path templates can be assigned');
  }

  const createdPaths = [];

  for (const item of assignments) {
    await assertAssociationAccess(actorUser, item.associationId, {
      requireActive: true,
      allowStudent: false,
      allowAdmin: false,
    });

    const selectedPhases = item.includedPhaseIds?.length
      ? template.phases.filter((ph) => item.includedPhaseIds.includes(ph.id))
      : template.phases;

    if (selectedPhases.length === 0) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'At least one learning phase must be included');
    }

    const studentPath = await prisma.$transaction(async (tx) => {
      const archived = await tx.studentLearningPath.updateMany({
        where: { associationId: item.associationId, status: 'ACTIVE' },
        data: { status: 'ARCHIVED', archivedAt: new Date() },
      });

      if (archived.count > 0) {
        await recordAcademicActivity(
          {
            associationId: item.associationId,
            actorId: actorUser.id,
            activityType: 'PATH_ARCHIVED',
            title: 'Previous Learning Path Archived',
            details: 'Previous active roadmap archived when assigning a new learning path.',
          },
          tx
        );
      }

      const created = await tx.studentLearningPath.create({
        data: {
          associationId: item.associationId,
          templateId: template.id,
          name: template.name,
          domain: template.domain,
          difficulty: template.difficulty,
          startDate: new Date(item.startDate),
          status: 'ACTIVE',
          phases: {
            create: selectedPhases.map((ph, idx) => ({
              title: ph.title,
              estimatedDuration: ph.estimatedDuration,
              sortOrder: idx + 1,
              topics: {
                create: ph.topics.map((tp, tIdx) => ({
                  title: tp.title,
                  subtopics: tp.subtopics,
                  resourceLabel: tp.resourceLabel,
                  resourceUrl: tp.resourceUrl,
                  estimatedHrs: tp.estimatedHrs,
                  sortOrder: tIdx + 1,
                })),
              },
            })),
          },
        },
        include: {
          phases: {
            orderBy: { sortOrder: 'asc' },
            include: { topics: { orderBy: { sortOrder: 'asc' } } },
          },
        },
      });

      await recordAcademicActivity(
        {
          associationId: item.associationId,
          actorId: actorUser.id,
          activityType: 'PATH_ASSIGNED',
          title: `Learning Path Assigned — ${template.name}`,
          details: `Independent ${selectedPhases.length}-phase roadmap instance created.`,
        },
        tx
      );

      return created;
    });

    createdPaths.push(studentPath);
  }

  return createdPaths;
}

export async function getStudentLearningPathsForAssociation(actorUser, associationId) {
  await assertAssociationAccess(actorUser, associationId, {
    allowStudent: true,
    allowAdmin: true,
  });

  return prisma.studentLearningPath.findMany({
    where: { associationId },
    orderBy: { createdAt: 'desc' },
    include: {
      phases: {
        orderBy: { sortOrder: 'asc' },
        include: { topics: { orderBy: { sortOrder: 'asc' } } },
      },
    },
  });
}

export async function updateTopicProgress(actorUser, topicId, status) {
  const topic = await prisma.studentLearningPathTopic.findUnique({
    where: { id: topicId },
    include: {
      phase: {
        include: {
          studentPath: true,
        },
      },
    },
  });

  if (!topic) throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);

  const associationId = topic.phase.studentPath.associationId;
  await assertAssociationAccess(actorUser, associationId, {
    requireActive: true,
    allowStudent: true,
    allowAdmin: false,
  });

  return prisma.$transaction(async (tx) => {
    const updatedTopic = await tx.studentLearningPathTopic.update({
      where: { id: topicId },
      data: {
        status,
        completedAt: status === 'COMPLETED' ? new Date() : null,
      },
    });

    const phaseTopics = await tx.studentLearningPathTopic.findMany({
      where: { phaseId: topic.phaseId },
    });

    const allTopicsDone = phaseTopics.every((t) => t.status === 'COMPLETED');
    const anyTopicStarted = phaseTopics.some((t) => t.status !== 'NOT_STARTED');
    const nextPhaseStatus = allTopicsDone
      ? 'COMPLETED'
      : anyTopicStarted
      ? 'IN_PROGRESS'
      : 'NOT_STARTED';

    await tx.studentLearningPathPhase.update({
      where: { id: topic.phaseId },
      data: {
        status: nextPhaseStatus,
        completedAt: allTopicsDone ? new Date() : null,
      },
    });

    const allTopicsInPath = await tx.studentLearningPathTopic.findMany({
      where: { phase: { studentPathId: topic.phase.studentPathId } },
    });

    const completedCount = allTopicsInPath.filter((t) => t.status === 'COMPLETED').length;
    const progressPct =
      allTopicsInPath.length > 0
        ? Number(((completedCount / allTopicsInPath.length) * 100).toFixed(2))
        : 0;

    const allPathCompleted =
      allTopicsInPath.length > 0 && completedCount === allTopicsInPath.length;

    await tx.studentLearningPath.update({
      where: { id: topic.phase.studentPathId },
      data: {
        progressPct,
        ...(allPathCompleted ? { status: 'COMPLETED', completedAt: new Date() } : {}),
      },
    });

    if (status === 'COMPLETED') {
      await recordAcademicActivity(
        {
          associationId,
          actorId: actorUser.id,
          activityType: 'TOPIC_COMPLETED',
          title: `Topic Completed — ${topic.title}`,
        },
        tx
      );
    }

    if (allTopicsDone && topic.phase.status !== 'COMPLETED') {
      await recordAcademicActivity(
        {
          associationId,
          actorId: actorUser.id,
          activityType: 'PHASE_COMPLETED',
          title: `Phase Completed — ${topic.phase.title}`,
        },
        tx
      );
    }

    return { topic: updatedTopic, progressPct, phaseStatus: nextPhaseStatus };
  });
}
