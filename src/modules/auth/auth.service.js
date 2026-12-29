import bcrypt from 'bcrypt';
import { prisma } from '../../config/prisma.js';
import { redis } from '../../config/redis.js';
import { env } from '../../config/env.js';
import { uploadBufferToCloudinary } from '../../config/cloudinary.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ROLES } from '../../constants/roles.js';
import { ApiError } from '../../utils/ApiError.js';
import { sendEmail } from '../../utils/email.js';
import {
  generateOpaqueToken,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/generateToken.js';
import { recordSecurityEvent } from '../security/security.service.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { invalidateAuthUserCache } from '../../middlewares/authenticate.middleware.js';

const BCRYPT_ROUNDS = 10;
const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;
const RESET_TTL_MINUTES = 30;

function sanitizeUser(user) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    ...(user.mentorProfile
      ? {
          mentorProfile: {
            id: user.mentorProfile.id,
            employeeId: user.mentorProfile.employeeId,
            photoUrl: user.mentorProfile.photoUrl,
            approvalStatus: user.mentorProfile.approvalStatus,
            isActive: user.mentorProfile.isActive,
          },
        }
      : {}),
  };
}

async function storeRefreshSession(userId, jti, refreshToken) {
  if (redis.status !== 'ready') return;
  await redis.set(
    `rt:${userId}:${jti}`,
    hashToken(refreshToken),
    'EX',
    REFRESH_TTL_SECONDS
  );
}

export async function registerMentor(data, files = {}, meta = {}) {
  const existingEmail = await prisma.user.findUnique({ where: { email: data.email } });
  if (existingEmail) {
    throw new ApiError(HTTP_STATUS.CONFLICT, 'An account with this email already exists');
  }

  const existingEmp = await prisma.mentorProfile.findUnique({
    where: { employeeId: data.employeeId },
  });
  if (existingEmp) {
    throw new ApiError(HTTP_STATUS.CONFLICT, 'A mentor with this Employee ID already exists');
  }

  let photoUpload = null;
  let resumeUpload = null;

  if (files.profilePicture?.[0]) {
    photoUpload = await uploadBufferToCloudinary(files.profilePicture[0].buffer, {
      folder: 'edvance/mentors/photos',
      resourceType: 'image',
    });
  }

  if (files.resume?.[0]) {
    resumeUpload = await uploadBufferToCloudinary(files.resume[0].buffer, {
      folder: 'edvance/mentors/resumes',
      resourceType: 'raw',
    });
  }

  const passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: data.email,
        passwordHash,
        fullName: data.fullName,
        role: ROLES.MENTOR,
        isActive: true,
      },
    });

    const mentorProfile = await tx.mentorProfile.create({
      data: {
        userId: user.id,
        employeeId: data.employeeId,
        phone: data.phone,
        photoUrl: photoUpload?.secure_url || null,
        photoPublicId: photoUpload?.public_id || null,
        qualification: data.qualification,
        college: data.college || null,
        yearsOfExperience: data.yearsOfExperience,
        linkedinUrl: data.linkedinUrl || null,
        skills: data.skills,
        bio: data.bio || null,
        resumeUrl: resumeUpload?.secure_url || null,
        resumePublicId: resumeUpload?.public_id || null,
        approvalStatus: 'PENDING',
        isActive: true,
      },
    });

    const application = await tx.mentorApplication.create({
      data: {
        mentorId: mentorProfile.id,
        status: 'PENDING',
      },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'MENTOR_REGISTERED',
        entityType: 'MentorApplication',
        entityId: application.id,
        details: { employeeId: data.employeeId },
      },
      tx
    );

    await recordSecurityEvent(
      {
        userId: user.id,
        eventType: 'ACCOUNT_STATUS_CHANGED',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { status: 'PENDING_APPROVAL' },
      },
      tx
    );

    return { user, mentorProfile, application };
  });

  return {
    user: sanitizeUser(created.user),
    mentorProfile: {
      id: created.mentorProfile.id,
      employeeId: created.mentorProfile.employeeId,
      approvalStatus: created.mentorProfile.approvalStatus,
    },
    application: {
      id: created.application.id,
      status: created.application.status,
      submittedAt: created.application.submittedAt,
    },
  };
}

export async function login({ email, password }, meta = {}) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      mentorProfile: true,
      studentProfile: true,
    },
  });

  if (!user) {
    await recordSecurityEvent({
      userId: null,
      eventType: 'LOGIN_FAILED',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { email },
    });
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.INVALID_CREDENTIALS);
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    await recordSecurityEvent({
      userId: user.id,
      eventType: 'LOGIN_FAILED',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.INVALID_CREDENTIALS);
  }

  if (!user.isActive) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.ACCOUNT_INACTIVE);
  }

  if (user.role === ROLES.MENTOR && user.mentorProfile) {
    if (user.mentorProfile.approvalStatus === 'PENDING') {
      throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.MENTOR_PENDING, [
        { code: 'PENDING_APPROVAL', status: 'PENDING' },
      ]);
    }
    if (user.mentorProfile.approvalStatus === 'REJECTED') {
      throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.MENTOR_REJECTED, [
        { code: 'REJECTED', status: 'REJECTED' },
      ]);
    }
    if (!user.mentorProfile.isActive) {
      throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.ACCOUNT_INACTIVE);
    }
  }

  const accessToken = signAccessToken({ sub: user.id, role: user.role });
  const { jti, token: refreshToken } = signRefreshToken({ sub: user.id, role: user.role });

  const cachedAuthUser = {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    isActive: user.isActive,
    mentorProfile: user.mentorProfile
      ? {
          id: user.mentorProfile.id,
          employeeId: user.mentorProfile.employeeId,
          photoUrl: user.mentorProfile.photoUrl,
          approvalStatus: user.mentorProfile.approvalStatus,
          isActive: user.mentorProfile.isActive,
        }
      : null,
    studentProfile: user.studentProfile ? { id: user.studentProfile.id } : null,
  };

  await Promise.all([
    storeRefreshSession(user.id, jti, refreshToken),
    redis.status === 'ready'
      ? redis.set(`auth:user:${user.id}`, JSON.stringify(cachedAuthUser), 'EX', 60).catch(() => {})
      : Promise.resolve(),
    prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    }),
    recordSecurityEvent({
      userId: user.id,
      eventType: 'LOGIN_SUCCESS',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
  ]);

  return {
    accessToken,
    refreshToken,
    user: sanitizeUser(user),
  };
}

export async function refreshSession(refreshToken, meta = {}) {
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid or expired refresh token');
  }

  if (redis.status === 'ready') {
    const key = `rt:${decoded.sub}:${decoded.jti}`;
    const storedHash = await redis.get(key);
    if (!storedHash || storedHash !== hashToken(refreshToken)) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Refresh token has been revoked');
    }
    await redis.del(key);
  }

  const user = await prisma.user.findUnique({ where: { id: decoded.sub } });
  if (!user || !user.isActive) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, MESSAGES.UNAUTHORIZED);
  }

  const newAccessToken = signAccessToken({ sub: user.id, role: user.role });
  const nextRefresh = signRefreshToken({ sub: user.id, role: user.role });

  await Promise.all([
    storeRefreshSession(user.id, nextRefresh.jti, nextRefresh.token),
    recordSecurityEvent({
      userId: user.id,
      eventType: 'TOKEN_REFRESHED',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
  ]);

  return {
    accessToken: newAccessToken,
    refreshToken: nextRefresh.token,
  };
}

export async function logout({ userId, accessPayload, refreshToken }, meta = {}) {
  const tasks = [
    invalidateAuthUserCache(userId),
    recordSecurityEvent({
      userId,
      eventType: 'LOGOUT',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }),
  ];

  if (redis.status === 'ready') {
    if (accessPayload?.jti && accessPayload?.exp) {
      const ttl = Math.max(1, accessPayload.exp - Math.floor(Date.now() / 1000));
      tasks.push(redis.set(`bl:access:${accessPayload.jti}`, '1', 'EX', ttl));
    }
    if (refreshToken) {
      try {
        const decoded = verifyRefreshToken(refreshToken);
        tasks.push(redis.del(`rt:${decoded.sub}:${decoded.jti}`));
      } catch {
        // Ignore malformed refresh token on logout
      }
    }
  }

  await Promise.all(tasks);
}

export async function requestPasswordReset(email, meta = {}) {
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !user.isActive) {
    return;
  }

  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + RESET_TTL_MINUTES * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    await tx.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    await tx.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    await recordSecurityEvent(
      {
        userId: user.id,
        eventType: 'PASSWORD_RESET_REQUESTED',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
      tx
    );
  });

  const resetUrl = `${env.CLIENT_URL}/reset-password?token=${rawToken}`;
  await sendEmail({
    to: user.email,
    subject: 'Edvance Password Reset',
    text: `Use this link to reset your password (expires in ${RESET_TTL_MINUTES} minutes): ${resetUrl}`,
  });
}

export async function resetPassword({ token, password }, meta = {}) {
  const tokenHash = hashToken(token);
  const resetRecord = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!resetRecord || resetRecord.usedAt || resetRecord.expiresAt < new Date()) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Password reset token is invalid or expired');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: resetRecord.userId },
      data: { passwordHash },
    });

    await tx.passwordResetToken.update({
      where: { id: resetRecord.id },
      data: { usedAt: new Date() },
    });

    await recordSecurityEvent(
      {
        userId: resetRecord.userId,
        eventType: 'PASSWORD_RESET_COMPLETED',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
      tx
    );
  });
}

export async function changePassword(userId, { currentPassword, newPassword }, meta = {}) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Current password is incorrect');
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    await recordSecurityEvent(
      {
        userId,
        eventType: 'PASSWORD_CHANGED',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
      tx
    );
  });
}
