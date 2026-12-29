import { prisma } from '../../config/prisma.js';
import { redis } from '../../config/redis.js';
import { uploadBufferToCloudinary } from '../../config/cloudinary.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ApiError } from '../../utils/ApiError.js';
import { sendEmail } from '../../utils/email.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { invalidateAuthUserCache } from '../../middlewares/authenticate.middleware.js';

async function invalidateAdminDashboardCache() {
  if (redis.status !== 'ready') return;
  try {
    const keys = await redis.keys('admin:dashboard:*');
    if (keys.length > 0) {
      await redis.del(...keys);
    }
  } catch {
    // Non-blocking cache invalidation
  }
}

export async function listApplications({ page = 1, limit = 20, status, search }) {
  const where = {
    ...(status ? { status } : {}),
    ...(search
      ? {
          mentor: {
            OR: [
              { employeeId: { contains: search, mode: 'insensitive' } },
              { user: { fullName: { contains: search, mode: 'insensitive' } } },
              { user: { email: { contains: search, mode: 'insensitive' } } },
            ],
          },
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.mentorApplication.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { submittedAt: 'desc' },
      include: {
        mentor: {
          include: {
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
    }),
    prisma.mentorApplication.count({ where }),
  ]);

  return { items, total, page, limit };
}

export async function getApplicationDetails(applicationId) {
  const application = await prisma.mentorApplication.findUnique({
    where: { id: applicationId },
    include: {
      mentor: {
        include: {
          user: { select: { id: true, fullName: true, email: true, isActive: true } },
          batch: true,
        },
      },
      history: {
        orderBy: { createdAt: 'desc' },
        include: {
          reviewedBy: { select: { id: true, fullName: true, email: true } },
        },
      },
    },
  });

  if (!application) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }
  return application;
}

export async function approveApplication(adminUserId, applicationId, { batchName } = {}) {
  const application = await prisma.mentorApplication.findUnique({
    where: { id: applicationId },
    include: {
      mentor: {
        include: {
          user: true,
          batch: true,
        },
      },
    },
  });

  if (!application) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  if (application.status !== 'PENDING') {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      `Application cannot be approved from ${application.status} status`
    );
  }

  const result = await prisma.$transaction(async (tx) => {
    const updatedApp = await tx.mentorApplication.update({
      where: { id: applicationId },
      data: {
        status: 'APPROVED',
        reviewedAt: new Date(),
      },
    });

    await tx.mentorProfile.update({
      where: { id: application.mentorId },
      data: { approvalStatus: 'APPROVED', isActive: true },
    });

    if (!application.mentor.batch) {
      await tx.batch.create({
        data: {
          mentorId: application.mentorId,
          name: batchName || `${application.mentor.user.fullName} Cohort`,
          isActive: true,
        },
      });
    }

    await tx.mentorApprovalHistory.create({
      data: {
        applicationId,
        decision: 'APPROVED',
        reviewedById: adminUserId,
        snapshot: {
          employeeId: application.mentor.employeeId,
          qualification: application.mentor.qualification,
        },
      },
    });

    await recordAuditLog(
      {
        actorId: adminUserId,
        action: 'MENTOR_APPLICATION_APPROVED',
        entityType: 'MentorApplication',
        entityId: applicationId,
        details: { mentorId: application.mentorId },
      },
      tx
    );

    return updatedApp;
  });

  await Promise.all([
    invalidateAdminDashboardCache(),
    invalidateAuthUserCache(application.mentor.userId),
  ]);

  await sendEmail({
    to: application.mentor.user.email,
    subject: 'Edvance Mentor Application Approved',
    text: `Congratulations ${application.mentor.user.fullName}, your Edvance mentor application has been approved. You can now sign in to your mentor dashboard.`,
  });

  return result;
}

export async function rejectApplication(adminUserId, applicationId, reason) {
  const application = await prisma.mentorApplication.findUnique({
    where: { id: applicationId },
    include: { mentor: { include: { user: true } } },
  });

  if (!application) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  if (application.status !== 'PENDING') {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      `Application cannot be rejected from ${application.status} status`
    );
  }

  const result = await prisma.$transaction(async (tx) => {
    const updatedApp = await tx.mentorApplication.update({
      where: { id: applicationId },
      data: {
        status: 'REJECTED',
        reviewedAt: new Date(),
        latestRejectionReason: reason,
      },
    });

    await tx.mentorProfile.update({
      where: { id: application.mentorId },
      data: { approvalStatus: 'REJECTED' },
    });

    await tx.mentorApprovalHistory.create({
      data: {
        applicationId,
        decision: 'REJECTED',
        reason,
        reviewedById: adminUserId,
      },
    });

    await recordAuditLog(
      {
        actorId: adminUserId,
        action: 'MENTOR_APPLICATION_REJECTED',
        entityType: 'MentorApplication',
        entityId: applicationId,
        details: { mentorId: application.mentorId, reason },
      },
      tx
    );

    return updatedApp;
  });

  await Promise.all([
    invalidateAdminDashboardCache(),
    invalidateAuthUserCache(application.mentor.userId),
  ]);
  return result;
}

export async function reapplyMentorApplication(payload, files = {}) {
  const user = await prisma.user.findUnique({
    where: { email: payload.email },
    include: {
      mentorProfile: {
        include: { application: true },
      },
    },
  });

  if (!user || !user.mentorProfile || !user.mentorProfile.application) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Mentor application not found');
  }

  const mentor = user.mentorProfile;
  const application = mentor.application;

  if (application.status !== 'REJECTED') {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Only rejected mentor applications can be updated and resubmitted'
    );
  }

  let resumeUpload = null;
  if (files.resume?.[0]) {
    resumeUpload = await uploadBufferToCloudinary(files.resume[0].buffer, {
      folder: 'edvance/mentors/resumes',
      resourceType: 'raw',
    });
  }

  return prisma.$transaction(async (tx) => {
    if (payload.fullName) {
      await tx.user.update({
        where: { id: user.id },
        data: { fullName: payload.fullName },
      });
    }

    await tx.mentorProfile.update({
      where: { id: mentor.id },
      data: {
        ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
        ...(payload.qualification !== undefined ? { qualification: payload.qualification } : {}),
        ...(payload.college !== undefined ? { college: payload.college } : {}),
        ...(payload.yearsOfExperience !== undefined
          ? { yearsOfExperience: payload.yearsOfExperience }
          : {}),
        ...(payload.linkedinUrl !== undefined ? { linkedinUrl: payload.linkedinUrl || null } : {}),
        ...(payload.skills !== undefined ? { skills: payload.skills } : {}),
        ...(payload.bio !== undefined ? { bio: payload.bio } : {}),
        ...(resumeUpload
          ? { resumeUrl: resumeUpload.secure_url, resumePublicId: resumeUpload.public_id }
          : {}),
        approvalStatus: 'PENDING',
      },
    });

    const updatedApp = await tx.mentorApplication.update({
      where: { id: application.id },
      data: {
        status: 'PENDING',
        submittedAt: new Date(),
        reapplicationCount: { increment: 1 },
      },
    });

    await tx.mentorApprovalHistory.create({
      data: {
        applicationId: application.id,
        decision: 'REAPPLIED',
        snapshot: payload,
      },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'MENTOR_REAPPLIED',
        entityType: 'MentorApplication',
        entityId: application.id,
      },
      tx
    );

    return updatedApp;
  });
}
