import { prisma } from '../../config/prisma.js';
import { redis } from '../../config/redis.js';

const DASHBOARD_CACHE_TTL_SECONDS = 120;
const inFlightRequests = new Map();

function getStartDateFromRange(range, startDateStr) {
  if (range === 'custom' && startDateStr) {
    return new Date(startDateStr);
  }
  const now = new Date();
  const daysMap = { '7d': 7, '30d': 30, '90d': 90, year: 365 };
  const days = daysMap[range] || 30;
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function buildTimeSeries(mentors, students) {
  const now = new Date();

  const weeklyLabels = [];
  const weeklyMentors = [];
  const weeklyStudents = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    weeklyLabels.push(DAY_NAMES[d.getDay()]);
    weeklyMentors.push(mentors.filter((m) => m.createdAt.toISOString().slice(0, 10) <= key).length);
    weeklyStudents.push(students.filter((s) => s.createdAt.toISOString().slice(0, 10) <= key).length);
  }

  const monthlyLabels = [];
  const monthlyMentorsCum = [];
  const monthlyStudentsCum = [];
  const monthlyMentorsNew = [];
  const monthlyStudentsNew = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    monthlyLabels.push(MONTH_NAMES[d.getMonth()]);
    monthlyMentorsCum.push(mentors.filter((m) => m.createdAt < nextMonth).length);
    monthlyStudentsCum.push(students.filter((s) => s.createdAt < nextMonth).length);
    monthlyMentorsNew.push(
      mentors.filter((m) => m.createdAt >= d && m.createdAt < nextMonth).length
    );
    monthlyStudentsNew.push(
      students.filter((s) => s.createdAt >= d && s.createdAt < nextMonth).length
    );
  }

  const yearlyLabels = [];
  const yearlyMentors = [];
  const yearlyStudents = [];
  for (let i = 2; i >= 0; i -= 1) {
    const yr = now.getFullYear() - i;
    const endOfYr = new Date(yr + 1, 0, 1);
    yearlyLabels.push(String(yr));
    yearlyMentors.push(mentors.filter((m) => m.createdAt < endOfYr).length);
    yearlyStudents.push(students.filter((s) => s.createdAt < endOfYr).length);
  }

  return {
    growth: {
      weekly: { labels: weeklyLabels, mentors: weeklyMentors, students: weeklyStudents },
      monthly: { labels: monthlyLabels, mentors: monthlyMentorsCum, students: monthlyStudentsCum },
      yearly: { labels: yearlyLabels, mentors: yearlyMentors, students: yearlyStudents },
    },
    monthlyBars: {
      labels: monthlyLabels,
      mentors: monthlyMentorsNew,
      students: monthlyStudentsNew,
    },
  };
}

async function computeAdminDashboard({ range, startDate, endDate }) {
  const from = getStartDateFromRange(range, startDate);
  const to = endDate ? new Date(endDate) : new Date();

  const [allMentors, allStudents, applications, recentAuditLogs] = await Promise.all([
    prisma.mentorProfile.findMany({ select: { createdAt: true } }),
    prisma.studentProfile.findMany({ select: { createdAt: true } }),
    prisma.mentorApplication.findMany({
      where: { submittedAt: { gte: from, lte: to } },
      select: { status: true },
    }),
    prisma.auditLog.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      include: { actor: { select: { id: true, fullName: true, role: true } } },
    }),
  ]);

  const mentorsInPeriod = allMentors.filter(
    (m) => m.createdAt >= from && m.createdAt <= to
  ).length;
  const studentsInPeriod = allStudents.filter(
    (s) => s.createdAt >= from && s.createdAt <= to
  ).length;

  let approvedApps = 0;
  let pendingApps = 0;
  let rejectedApps = 0;
  for (const app of applications) {
    if (app.status === 'APPROVED') approvedApps += 1;
    else if (app.status === 'PENDING') pendingApps += 1;
    else if (app.status === 'REJECTED') rejectedApps += 1;
  }

  const series = buildTimeSeries(allMentors, allStudents);

  return {
    range,
    period: { from, to },
    userDistribution: {
      mentors: mentorsInPeriod,
      students: studentsInPeriod,
      total: mentorsInPeriod + studentsInPeriod,
    },
    applicationStatus: {
      approved: approvedApps,
      pending: pendingApps,
      rejected: rejectedApps,
      total: approvedApps + pendingApps + rejectedApps,
    },
    growth: series.growth,
    monthlyBars: series.monthlyBars,
    recentActivity: recentAuditLogs,
  };
}

export async function getAdminDashboardAnalytics({ range = '30d', startDate, endDate }) {
  const cacheKey = `admin:dashboard:v2:${range}:${startDate || ''}:${endDate || ''}`;

  if (redis.status === 'ready') {
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached);
  }

  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey);
  }

  const work = computeAdminDashboard({ range, startDate, endDate })
    .then(async (payload) => {
      if (redis.status === 'ready') {
        await redis
          .set(cacheKey, JSON.stringify(payload), 'EX', DASHBOARD_CACHE_TTL_SECONDS)
          .catch(() => {});
      }
      return payload;
    })
    .finally(() => {
      inFlightRequests.delete(cacheKey);
    });

  inFlightRequests.set(cacheKey, work);
  return work;
}
