import { prisma } from '../../config/prisma.js';
import { redis } from '../../config/redis.js';
import { uploadBufferToCloudinary } from '../../config/cloudinary.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ApiError } from '../../utils/ApiError.js';
import { invalidateAuthUserCache } from '../../middlewares/authenticate.middleware.js';

const MENTOR_DASHBOARD_TTL_SECONDS = 60;
const inFlightMentorDashboard = new Map();

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export async function listMentors({ page = 1, limit = 20, search, approvalStatus, isActive }) {
  const where = {
    ...(approvalStatus ? { approvalStatus } : {}),
    ...(isActive !== undefined ? { isActive } : {}),
    ...(search
      ? {
          OR: [
            { employeeId: { contains: search, mode: 'insensitive' } },
            { user: { fullName: { contains: search, mode: 'insensitive' } } },
            { user: { email: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.mentorProfile.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, fullName: true, email: true, isActive: true } },
        batch: { select: { id: true, name: true, isActive: true } },
        application: { select: { id: true, status: true } },
      },
    }),
    prisma.mentorProfile.count({ where }),
  ]);

  return { items, total, page, limit };
}

export async function getMentorById(mentorId) {
  const mentor = await prisma.mentorProfile.findUnique({
    where: { id: mentorId },
    include: {
      user: { select: { id: true, fullName: true, email: true, isActive: true, createdAt: true } },
      batch: true,
      application: {
        include: { history: { orderBy: { createdAt: 'desc' } } },
      },
    },
  });

  if (!mentor) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }
  return mentor;
}

export async function getMyMentorProfile(userId) {
  const mentor = await prisma.mentorProfile.findUnique({
    where: { userId },
    include: {
      user: { select: { id: true, fullName: true, email: true, isActive: true } },
      batch: true,
    },
  });
  if (!mentor) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }
  return mentor;
}

export async function updateMyMentorProfile(userId, payload, files = {}) {
  const mentor = await prisma.mentorProfile.findUnique({ where: { userId } });
  if (!mentor) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);
  }

  let photoUpload = null;
  let resumeUpload = null;

  if (files.photo?.[0]) {
    photoUpload = await uploadBufferToCloudinary(files.photo[0].buffer, {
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

  const updated = await prisma.$transaction(async (tx) => {
    if (payload.fullName) {
      await tx.user.update({
        where: { id: userId },
        data: { fullName: payload.fullName },
      });
    }

    return tx.mentorProfile.update({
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
        ...(photoUpload
          ? { photoUrl: photoUpload.secure_url, photoPublicId: photoUpload.public_id }
          : {}),
        ...(resumeUpload
          ? { resumeUrl: resumeUpload.secure_url, resumePublicId: resumeUpload.public_id }
          : {}),
      },
      include: {
        user: { select: { id: true, fullName: true, email: true, isActive: true } },
        batch: true,
      },
    });
  });

  await invalidateAuthUserCache(userId);
  return updated;
}

export async function getMentorDashboardAnalytics(userId, { range = '30d', startDate, endDate }) {
  const cacheKey = `mentor:dashboard:v1:${userId}:${range}:${startDate || ''}:${endDate || ''}`;

  if (redis.status === 'ready') {
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached);
  }

  if (inFlightMentorDashboard.has(cacheKey)) {
    return inFlightMentorDashboard.get(cacheKey);
  }

  const work = (async () => {
    const mentor = await prisma.mentorProfile.findUnique({ where: { userId } });
    if (!mentor) throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);

    const now = new Date();
    const daysMap = { '7d': 7, '30d': 30, '90d': 90 };
    const from =
      range === 'custom' && startDate
        ? new Date(startDate)
        : new Date(now.getTime() - (daysMap[range] || 30) * 24 * 60 * 60 * 1000);
    const to = range === 'custom' && endDate ? new Date(endDate) : now;

    const [associations, learningPaths, tasks, recentActivities] = await Promise.all([
      prisma.mentorStudentAssociation.findMany({
        where: { mentorId: mentor.id, status: 'ACTIVE' },
        include: {
          student: { include: { user: { select: { isActive: true, fullName: true } } } },
        },
      }),
      prisma.studentLearningPath.findMany({
        where: { association: { mentorId: mentor.id, status: 'ACTIVE' }, status: { not: 'ARCHIVED' } },
        select: { status: true, progressPct: true },
      }),
      prisma.weeklyTask.findMany({
        where: {
          association: { mentorId: mentor.id },
          isDraft: false,
          assignedDate: { gte: from, lte: to },
        },
        select: { weekNumber: true, status: true, assignedDate: true },
      }),
      prisma.academicActivityHistory.findMany({
        where: { association: { mentorId: mentor.id } },
        take: 6,
        orderBy: { occurredAt: 'desc' },
        include: {
          association: {
            include: {
              student: { include: { user: { select: { fullName: true } } } },
            },
          },
        },
      }),
    ]);

    const activeStudents = associations.filter((a) => a.student.user.isActive).length;
    const inactiveStudents = associations.length - activeStudents;

    const completedPaths = learningPaths.filter((p) => p.status === 'COMPLETED').length;
    const inProgressPaths = learningPaths.filter(
      (p) => p.status === 'ACTIVE' && Number(p.progressPct) > 0
    ).length;
    const notStartedPaths = Math.max(
      0,
      associations.length - completedPaths - inProgressPaths
    );

    const weeklyLabels = [];
    const weeklyValues = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      weeklyLabels.push(DAY_NAMES[d.getDay()]);
      weeklyValues.push(
        associations.filter((a) => a.associatedAt.toISOString().slice(0, 10) <= key).length
      );
    }

    const monthlyLabels = [];
    const monthlyValues = [];
    for (let i = 5; i >= 0; i -= 1) {
      const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const labelDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      monthlyLabels.push(MONTH_NAMES[labelDate.getMonth()]);
      monthlyValues.push(associations.filter((a) => a.associatedAt < nextMonth).length);
    }

    const yearlyLabels = [];
    const yearlyValues = [];
    for (let i = 2; i >= 0; i -= 1) {
      const yr = now.getFullYear() - i;
      const endOfYr = new Date(yr + 1, 0, 1);
      yearlyLabels.push(String(yr));
      yearlyValues.push(associations.filter((a) => a.associatedAt < endOfYr).length);
    }

    const weekBuckets = [1, 2, 3, 4];
    const weekAssigned = weekBuckets.map(
      (wk) => tasks.filter((t) => t.weekNumber === wk).length
    );
    const weekCompleted = weekBuckets.map(
      (wk) => tasks.filter((t) => t.weekNumber === wk && t.status === 'COMPLETED').length
    );
    const weekPending = weekBuckets.map(
      (wk) => tasks.filter((t) => t.weekNumber === wk && t.status !== 'COMPLETED').length
    );

    const monthTaskLabels = monthlyLabels.slice(-4);
    const monthTaskStarts = [3, 2, 1, 0].map(
      (i) => new Date(now.getFullYear(), now.getMonth() - i, 1)
    );
    const monthAssigned = monthTaskStarts.map((start, idx) => {
      const end =
        idx < monthTaskStarts.length - 1
          ? monthTaskStarts[idx + 1]
          : new Date(now.getFullYear(), now.getMonth() + 1, 1);
      return tasks.filter((t) => t.assignedDate >= start && t.assignedDate < end).length;
    });
    const monthCompleted = monthTaskStarts.map((start, idx) => {
      const end =
        idx < monthTaskStarts.length - 1
          ? monthTaskStarts[idx + 1]
          : new Date(now.getFullYear(), now.getMonth() + 1, 1);
      return tasks.filter(
        (t) => t.assignedDate >= start && t.assignedDate < end && t.status === 'COMPLETED'
      ).length;
    });
    const monthPending = monthAssigned.map((tot, idx) => Math.max(0, tot - monthCompleted[idx]));

    const result = {
      active: activeStudents,
      inactive: inactiveStudents,
      completed: completedPaths,
      inProgress: inProgressPaths,
      notStarted: notStartedPaths,
      growth: {
        weekly: { labels: weeklyLabels, values: weeklyValues },
        monthly: { labels: monthlyLabels, values: monthlyValues },
        yearly: { labels: yearlyLabels, values: yearlyValues },
      },
      tasks: {
        week: {
          labels: ['W1', 'W2', 'W3', 'W4'],
          assigned: weekAssigned,
          completed: weekCompleted,
          pending: weekPending,
        },
        month: {
          labels: monthTaskLabels,
          assigned: monthAssigned,
          completed: monthCompleted,
          pending: monthPending,
        },
      },
      activityEvents: recentActivities.map((ev) => ({
        id: ev.id,
        activityType: ev.activityType,
        title: `${ev.title} (${ev.association.student.user.fullName})`,
        occurredAt: ev.occurredAt,
      })),
    };

    if (redis.status === 'ready') {
      await redis
        .set(cacheKey, JSON.stringify(result), 'EX', MENTOR_DASHBOARD_TTL_SECONDS)
        .catch(() => {});
    }

    return result;
  })().finally(() => {
    inFlightMentorDashboard.delete(cacheKey);
  });

  inFlightMentorDashboard.set(cacheKey, work);
  return work;
}

export async function getMentorProgressOverview(userId) {
  const mentor = await prisma.mentorProfile.findUnique({ where: { userId } });
  if (!mentor) throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.NOT_FOUND);

  const [associations, tasks, submissions] = await Promise.all([
    prisma.mentorStudentAssociation.findMany({
      where: { mentorId: mentor.id, status: 'ACTIVE' },
      include: {
        student: { include: { user: { select: { id: true, fullName: true, email: true } } } },
        learningPaths: {
          where: { status: 'ACTIVE' },
          take: 1,
          select: { id: true, name: true, progressPct: true },
        },
      },
    }),
    prisma.weeklyTask.findMany({
      where: { association: { mentorId: mentor.id }, isDraft: false },
      select: { id: true, status: true, weekNumber: true },
    }),
    prisma.taskSubmission.findMany({
      where: { task: { association: { mentorId: mentor.id } } },
      take: 8,
      orderBy: { submittedAt: 'desc' },
      include: {
        task: {
          include: {
            association: {
              include: {
                student: {
                  include: { user: { select: { id: true, fullName: true } } },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  const totalTasks = tasks.length || 1;
  const countBy = (st) => tasks.filter((t) => t.status === st).length;

  const taskBreakdown = [
    { label: 'Completed', status: 'COMPLETED', count: countBy('COMPLETED'), color: '#15803D', dotClass: 'bg-success' },
    { label: 'In Progress', status: 'IN_PROGRESS', count: countBy('IN_PROGRESS'), color: '#00324B', dotClass: 'bg-light-primary' },
    { label: 'Pending Review', status: 'PENDING_REVIEW', count: countBy('PENDING_REVIEW'), color: '#B45309', dotClass: 'bg-warning' },
    { label: 'Needs Revision', status: 'NEEDS_REVISION', count: countBy('NEEDS_REVISION'), color: '#BA1A1A', dotClass: 'bg-light-error' },
    { label: 'Not Started', status: 'NOT_STARTED', count: countBy('NOT_STARTED'), color: '#8C9198', dotClass: 'bg-light-outline' },
  ].map((item) => ({
    ...item,
    pct: tasks.length > 0 ? Math.round((item.count / totalTasks) * 100) : 0,
  }));

  const weeklyTrends = [1, 2, 3, 4, 5, 6].map((wk) => ({
    label: `W${wk}`,
    completedCount: tasks.filter((t) => t.weekNumber === wk && t.status === 'COMPLETED').length,
  }));

  const studentComparison = associations.map((a) => ({
    associationId: a.id,
    studentId: a.student.id,
    name: a.student.user.fullName,
    pct: Number(a.learningPaths[0]?.progressPct || 0),
  }));

  const recentSubmissions = submissions.map((s) => ({
    submissionId: s.id,
    associationId: s.task.associationId,
    studentId: s.task.association.studentId,
    studentName: s.task.association.student.user.fullName,
    taskTitle: s.task.title,
    submittedAt: s.submittedAt,
    status: s.status,
  }));

  return {
    totalTasks: tasks.length,
    taskBreakdown,
    weeklyTrends,
    studentComparison,
    recentSubmissions,
  };
}
