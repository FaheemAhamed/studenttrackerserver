import bcrypt from 'bcrypt';
import { prisma } from '../../config/prisma.js';
import { uploadBufferToCloudinary } from '../../config/cloudinary.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ROLES } from '../../constants/roles.js';
import { ApiError } from '../../utils/ApiError.js';
import { generateOpaqueToken } from '../../utils/generateToken.js';
import { recordAuditLog } from '../audit/audit.service.js';

const BCRYPT_ROUNDS = 12;

async function getMentorWithBatch(userId, tx = prisma) {
  const mentor = await tx.mentorProfile.findUnique({
    where: { userId },
    include: { batch: true },
  });

  if (!mentor || mentor.approvalStatus !== 'APPROVED' || !mentor.isActive) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, 'Active approved mentor profile required');
  }

  if (!mentor.batch) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Mentor must have an active batch before enrolling students'
    );
  }

  return mentor;
}

async function enrollOrAssociateStudent(tx, mentor, actorUserId, payload) {
  const existingUser = await tx.user.findUnique({
    where: { email: payload.email },
    include: { studentProfile: true },
  });

  if (existingUser && existingUser.role !== ROLES.STUDENT) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      `Email ${payload.email} is already registered under a non-student role`
    );
  }

  let studentProfile = existingUser?.studentProfile || null;
  let createdNewUser = false;

  if (!existingUser) {
    const rawPassword = payload.temporaryPassword || `Edv@${generateOpaqueToken(6)}`;
    const passwordHash = await bcrypt.hash(rawPassword, BCRYPT_ROUNDS);

    const user = await tx.user.create({
      data: {
        email: payload.email,
        passwordHash,
        fullName: payload.fullName,
        role: ROLES.STUDENT,
        isActive: true,
      },
    });

    studentProfile = await tx.studentProfile.create({
      data: {
        userId: user.id,
        phone: payload.phone,
        college: payload.college || null,
        degree: payload.degree || null,
        branch: payload.branch || null,
        graduationYear: payload.graduationYear || null,
        skills: payload.skills || [],
      },
    });
    createdNewUser = true;
  }

  const existingActiveAssoc = await tx.mentorStudentAssociation.findFirst({
    where: {
      mentorId: mentor.id,
      studentId: studentProfile.id,
      status: 'ACTIVE',
    },
  });

  if (existingActiveAssoc) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      `Student ${payload.email} is already actively associated with you`
    );
  }

  const association = await tx.mentorStudentAssociation.create({
    data: {
      mentorId: mentor.id,
      studentId: studentProfile.id,
      batchId: mentor.batch.id,
      status: 'ACTIVE',
    },
  });

  await recordAuditLog(
    {
      actorId: actorUserId,
      action: createdNewUser ? 'STUDENT_CREATED_AND_ASSOCIATED' : 'EXISTING_STUDENT_ASSOCIATED',
      entityType: 'MentorStudentAssociation',
      entityId: association.id,
      details: { studentId: studentProfile.id, email: payload.email },
    },
    tx
  );

  return { studentProfile, association, createdNewUser };
}

export async function registerStudentForMentor(mentorUserId, payload) {
  return prisma.$transaction(async (tx) => {
    const mentor = await getMentorWithBatch(mentorUserId, tx);
    return enrollOrAssociateStudent(tx, mentor, mentorUserId, payload);
  });
}

export async function bulkImportStudentsForMentor(mentorUserId, studentsList) {
  const results = { created: 0, associated: 0, skipped: [] };

  const mentor = await getMentorWithBatch(mentorUserId);

  for (const item of studentsList) {
    try {
      const outcome = await prisma.$transaction((tx) =>
        enrollOrAssociateStudent(tx, mentor, mentorUserId, item)
      );
      if (outcome.createdNewUser) results.created += 1;
      else results.associated += 1;
    } catch (err) {
      results.skipped.push({ email: item.email, reason: err.message });
    }
  }

  return results;
}

export async function listStudents({ actorUser, page = 1, limit = 20, search, college, status }) {
  if (actorUser.role === ROLES.MENTOR) {
    // mentorProfile is preloaded by authenticate(), so no extra lookup round trip is needed.
    const mentorId = actorUser.mentorProfile?.id;
    if (!mentorId) throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);

    const where = {
      mentorId,
      status: 'ACTIVE',
      student: {
        ...(college ? { college } : {}),
        user: {
          ...(status ? { isActive: status === 'ACTIVE' } : {}),
          ...(search
            ? {
                OR: [
                  { fullName: { contains: search, mode: 'insensitive' } },
                  { email: { contains: search, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
      },
    };

    const [associations, total] = await Promise.all([
      prisma.mentorStudentAssociation.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { associatedAt: 'desc' },
        include: {
          batch: { select: { id: true, name: true } },
          student: {
            include: {
              user: { select: { id: true, fullName: true, email: true, isActive: true } },
            },
          },
        },
      }),
      prisma.mentorStudentAssociation.count({ where }),
    ]);

    return { items: associations, total, page, limit };
  }

  const where = {
    ...(college ? { college } : {}),
    user: {
      ...(status ? { isActive: status === 'ACTIVE' } : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
  };

  const [items, total] = await Promise.all([
    prisma.studentProfile.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, fullName: true, email: true, isActive: true } },
        associations: {
          where: { status: 'ACTIVE' },
          include: {
            batch: { select: { id: true, name: true } },
            mentor: { include: { user: { select: { fullName: true } } } },
          },
        },
      },
    }),
    prisma.studentProfile.count({ where }),
  ]);

  return { items, total, page, limit };
}

export async function getStudentDetails(actorUser, studentId) {
  if (actorUser.role === ROLES.MENTOR) {
    // Use the preloaded mentor id. Refuse outright when it is missing: passing an
    // undefined mentorId to Prisma would drop the filter and match any association.
    const mentorId = actorUser.mentorProfile?.id;
    if (!mentorId) throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
    const assoc = await prisma.mentorStudentAssociation.findFirst({
      where: { mentorId, studentId, status: 'ACTIVE' },
      select: { id: true },
    });
    if (!assoc) {
      throw new ApiError(HTTP_STATUS.FORBIDDEN, 'Student is not in your active mentorship cohort');
    }
  } else if (actorUser.role === ROLES.STUDENT) {
    if (!actorUser.studentProfile || actorUser.studentProfile.id !== studentId) {
      throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.FORBIDDEN);
    }
  }

  const student = await prisma.studentProfile.findUnique({
    where: { id: studentId },
    include: {
      user: { select: { id: true, fullName: true, email: true, isActive: true, createdAt: true } },
      associations: {
        include: {
          batch: { select: { id: true, name: true } },
          mentor: {
            select: {
              id: true,
              employeeId: true,
              user: { select: { fullName: true, email: true } },
            },
          },
          // Most recent learning path per association, so clients don't need a second request.
          learningPaths: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { id: true, templateId: true, name: true },
          },
        },
      },
    },
  });

  if (!student) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  return student;
}

export async function updatePermittedStudentProfile(userId, payload, photoFile = null) {
  const existing = await prisma.studentProfile.findUnique({ where: { userId } });
  if (!existing) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  let photoUpload = null;
  if (photoFile) {
    photoUpload = await uploadBufferToCloudinary(photoFile.buffer, {
      folder: 'edvance/students/photos',
      resourceType: 'image',
    });
  }

  const updateData = {
    ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
    ...(payload.skills !== undefined ? { skills: payload.skills } : {}),
    ...(payload.bio !== undefined ? { bio: payload.bio } : {}),
    ...(photoUpload
      ? { photoUrl: photoUpload.secure_url, photoPublicId: photoUpload.public_id }
      : {}),
  };

  return prisma.$transaction(async (tx) => {
    const updated = await tx.studentProfile.update({
      where: { id: existing.id },
      data: updateData,
    });

    await tx.studentProfileHistory.create({
      data: {
        studentId: existing.id,
        changedById: userId,
        changeType: 'DIRECT_PERMITTED_UPDATE',
        previousData: {
          phone: existing.phone,
          skills: existing.skills,
          bio: existing.bio,
          photoUrl: existing.photoUrl,
        },
        newData: updateData,
      },
    });

    return updated;
  });
}

export async function mentorUpdateStudent(actorUser, studentId, payload) {
  const mentorId = actorUser.mentorProfile?.id;
  if (!mentorId) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, 'Student is not actively associated with you');
  }

  // The association check and the student load are independent, so run them concurrently.
  const [assoc, existing] = await Promise.all([
    prisma.mentorStudentAssociation.findFirst({
      where: { mentorId, studentId, status: 'ACTIVE' },
      select: { id: true },
    }),
    prisma.studentProfile.findUnique({
      where: { id: studentId },
      include: { user: true },
    }),
  ]);
  if (!assoc) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, 'Student is not actively associated with you');
  }
  if (!existing) throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);

  return prisma.$transaction(async (tx) => {
    if (payload.fullName) {
      await tx.user.update({
        where: { id: existing.userId },
        data: { fullName: payload.fullName },
      });
    }

    const updated = await tx.studentProfile.update({
      where: { id: studentId },
      data: {
        ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
        ...(payload.college !== undefined ? { college: payload.college } : {}),
        ...(payload.degree !== undefined ? { degree: payload.degree } : {}),
        ...(payload.branch !== undefined ? { branch: payload.branch } : {}),
        ...(payload.graduationYear !== undefined ? { graduationYear: payload.graduationYear } : {}),
        ...(payload.skills !== undefined ? { skills: payload.skills } : {}),
      },
      include: { user: { select: { id: true, fullName: true, email: true, isActive: true } } },
    });

    await tx.studentProfileHistory.create({
      data: {
        studentId,
        changedById: actorUser.id,
        changeType: 'MENTOR_DIRECT_UPDATE',
        previousData: {
          fullName: existing.user.fullName,
          phone: existing.phone,
          college: existing.college,
          degree: existing.degree,
          branch: existing.branch,
          graduationYear: existing.graduationYear,
          skills: existing.skills,
        },
        newData: payload,
      },
    });

    return updated;
  });
}
