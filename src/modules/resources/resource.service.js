import { prisma } from '../../config/prisma.js';
import { uploadBufferToCloudinary } from '../../config/cloudinary.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ROLES } from '../../constants/roles.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertAssociationAccess } from '../associations/association.service.js';

export async function createResource(mentorUserId, payload, file = null) {
  const mentor = await prisma.mentorProfile.findUnique({ where: { userId: mentorUserId } });
  if (!mentor || mentor.approvalStatus !== 'APPROVED' || !mentor.isActive) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, 'Active approved mentor profile required');
  }

  let fileUpload = null;
  if (file) {
    fileUpload = await uploadBufferToCloudinary(file.buffer, {
      folder: 'edvance/resources',
      resourceType: 'auto',
    });
  }

  return prisma.learningResource.create({
    data: {
      mentorId: mentor.id,
      title: payload.title,
      description: payload.description || null,
      category: payload.category,
      domain: payload.domain,
      resourceType: payload.resourceType,
      externalUrl: payload.externalUrl || null,
      fileUrl: fileUpload?.secure_url || null,
      filePublicId: fileUpload?.public_id || null,
    },
  });
}

export async function listResources({ actorUser, category, domain, search, page = 1, limit = 20 }) {
  if (actorUser.role === ROLES.STUDENT) {
    const student = await prisma.studentProfile.findUnique({ where: { userId: actorUser.id } });
    if (!student) throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);

    const where = {
      association: { studentId: student.id, status: 'ACTIVE' },
      resource: {
        isActive: true,
        ...(category ? { category } : {}),
        ...(domain ? { domain } : {}),
        ...(search ? { title: { contains: search, mode: 'insensitive' } } : {}),
      },
    };

    const [items, total] = await Promise.all([
      prisma.studentResourceAssignment.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { assignedAt: 'desc' },
        include: { resource: true },
      }),
      prisma.studentResourceAssignment.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  let mentorFilter = {};
  if (actorUser.role === ROLES.MENTOR) {
    const mentor = await prisma.mentorProfile.findUnique({ where: { userId: actorUser.id } });
    if (!mentor) throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
    mentorFilter = { mentorId: mentor.id };
  }

  const where = {
    ...mentorFilter,
    isActive: true,
    ...(category ? { category } : {}),
    ...(domain ? { domain } : {}),
    ...(search ? { title: { contains: search, mode: 'insensitive' } } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.learningResource.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.learningResource.count({ where }),
  ]);

  return { items, total, page, limit };
}

export async function assignResource(actorUser, resourceId, { associationIds, notes }) {
  const resource = await prisma.learningResource.findUnique({
    where: { id: resourceId },
    include: { mentor: true },
  });

  if (!resource || !resource.isActive) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }
  if (resource.mentor.userId !== actorUser.id) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
  }

  const assignments = [];
  for (const associationId of associationIds) {
    await assertAssociationAccess(actorUser, associationId, {
      requireActive: true,
      allowStudent: false,
      allowAdmin: false,
    });

    const assignment = await prisma.studentResourceAssignment.upsert({
      where: { resourceId_associationId: { resourceId, associationId } },
      update: { notes: notes || null },
      create: { resourceId, associationId, notes: notes || null },
    });
    assignments.push(assignment);
  }

  return assignments;
}
