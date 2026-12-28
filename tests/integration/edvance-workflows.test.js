import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { disconnectPrisma, prisma } from '../../src/config/prisma.js';
import { connectRedis, disconnectRedis } from '../../src/config/redis.js';

const app = createApp();
const runTag = crypto.randomBytes(4).toString('hex');

const createdUserIds = [];
const createdMentorIds = [];
const createdStudentIds = [];

async function cleanupTestArtifacts() {
  if (createdMentorIds.length === 0 && createdStudentIds.length === 0 && createdUserIds.length === 0) {
    return;
  }

  const assocRows = await prisma.mentorStudentAssociation.findMany({
    where: {
      OR: [
        { mentorId: { in: createdMentorIds } },
        { studentId: { in: createdStudentIds } },
      ],
    },
    select: { id: true },
  });
  const assocIds = assocRows.map((a) => a.id);

  if (assocIds.length > 0) {
    await prisma.academicActivityHistory.deleteMany({ where: { associationId: { in: assocIds } } });
    await prisma.studentResourceAssignment.deleteMany({ where: { associationId: { in: assocIds } } });

    const tasks = await prisma.weeklyTask.findMany({
      where: { associationId: { in: assocIds } },
      select: { id: true },
    });
    const taskIds = tasks.map((t) => t.id);

    if (taskIds.length > 0) {
      const subs = await prisma.taskSubmission.findMany({
        where: { taskId: { in: taskIds } },
        select: { id: true },
      });
      const subIds = subs.map((s) => s.id);
      if (subIds.length > 0) {
        await prisma.taskEvaluation.deleteMany({ where: { submissionId: { in: subIds } } });
        await prisma.submissionVersion.deleteMany({ where: { submissionId: { in: subIds } } });
        await prisma.taskSubmission.deleteMany({ where: { id: { in: subIds } } });
      }
      await prisma.weeklyTask.deleteMany({ where: { id: { in: taskIds } } });
    }

    const paths = await prisma.studentLearningPath.findMany({
      where: { associationId: { in: assocIds } },
      select: { id: true },
    });
    const pathIds = paths.map((p) => p.id);
    if (pathIds.length > 0) {
      await prisma.studentLearningPathTopic.deleteMany({
        where: { phase: { studentPathId: { in: pathIds } } },
      });
      await prisma.studentLearningPathPhase.deleteMany({
        where: { studentPathId: { in: pathIds } },
      });
      await prisma.studentLearningPath.deleteMany({ where: { id: { in: pathIds } } });
    }

    await prisma.studentTransferRequest.deleteMany({
      where: { sourceAssociationId: { in: assocIds } },
    });
    await prisma.mentorStudentAssociation.deleteMany({ where: { id: { in: assocIds } } });
  }

  if (createdMentorIds.length > 0) {
    await prisma.learningPathTemplate.deleteMany({ where: { mentorId: { in: createdMentorIds } } });
    await prisma.learningResource.deleteMany({ where: { mentorId: { in: createdMentorIds } } });
    await prisma.mentorDeactivationRequest.deleteMany({ where: { mentorId: { in: createdMentorIds } } });
    await prisma.batch.deleteMany({ where: { mentorId: { in: createdMentorIds } } });

    const apps = await prisma.mentorApplication.findMany({
      where: { mentorId: { in: createdMentorIds } },
      select: { id: true },
    });
    const appIds = apps.map((a) => a.id);
    if (appIds.length > 0) {
      await prisma.mentorApprovalHistory.deleteMany({ where: { applicationId: { in: appIds } } });
      await prisma.mentorApplication.deleteMany({ where: { id: { in: appIds } } });
    }
    await prisma.mentorProfile.deleteMany({ where: { id: { in: createdMentorIds } } });
  }

  if (createdStudentIds.length > 0) {
    await prisma.studentProfileChangeRequest.deleteMany({
      where: { studentId: { in: createdStudentIds } },
    });
    await prisma.studentProfileHistory.deleteMany({
      where: { studentId: { in: createdStudentIds } },
    });
    await prisma.studentProfile.deleteMany({ where: { id: { in: createdStudentIds } } });
  }

  if (createdUserIds.length > 0) {
    await prisma.securityEvent.deleteMany({ where: { userId: { in: createdUserIds } } });
    await prisma.auditLog.deleteMany({ where: { actorId: { in: createdUserIds } } });
    await prisma.passwordResetToken.deleteMany({ where: { userId: { in: createdUserIds } } });
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
}

describe('Edvance End-to-End Workflows', () => {
  let adminEmail;
  let adminToken;
  let mentor1Email;
  let mentor1Token;
  let mentor1AppId;
  let mentor1ProfileId;
  let mentor2Email;
  let mentor2Token;
  let mentor2ProfileId;
  let studentEmail;
  let studentToken;
  let studentProfileId;
  let assoc1Id;
  let assoc2Id;

  before(async () => {
    await prisma.$connect();
    try {
      await connectRedis();
    } catch {
      // Redis optional fallback in isolated test runs
    }

    adminEmail = `admin.${runTag}@edvance.test`;
    const passwordHash = await bcrypt.hash('Edvance@2026', 10);
    const adminUser = await prisma.user.create({
      data: {
        email: adminEmail,
        passwordHash,
        fullName: 'Test Administrator',
        role: 'ADMIN',
        isActive: true,
      },
    });
    createdUserIds.push(adminUser.id);
  });

  after(async () => {
    await cleanupTestArtifacts();
    await Promise.allSettled([disconnectPrisma(), disconnectRedis()]);
  });

  it('1. Registers Mentor 1 as PENDING, blocks login before approval, approves via Admin, and logs in', async () => {
    mentor1Email = `mentor1.${runTag}@edvance.test`;

    const regRes = await request(app)
      .post('/api/v1/auth/register/mentor')
      .send({
        fullName: 'Mentor One',
        employeeId: `EMP1_${runTag}`,
        email: mentor1Email,
        phone: '9876543210',
        qualification: 'M.Tech CSE',
        yearsOfExperience: 6,
        skills: ['React', 'Node.js'],
        password: 'Password@123',
        confirmPassword: 'Password@123',
      });

    assert.equal(regRes.status, 201);
    assert.equal(regRes.body.data.application.status, 'PENDING');
    mentor1AppId = regRes.body.data.application.id;
    mentor1ProfileId = regRes.body.data.mentorProfile.id;
    createdUserIds.push(regRes.body.data.user.id);
    createdMentorIds.push(mentor1ProfileId);

    const pendingLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: mentor1Email, password: 'Password@123' });
    assert.equal(pendingLogin.status, 403);

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: adminEmail, password: 'Edvance@2026' });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.body.data.accessToken;

    const approveRes = await request(app)
      .post(`/api/v1/mentor-applications/${mentor1AppId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ batchName: `Cohort-${runTag}` });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.data.application.status, 'APPROVED');

    const mentorLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: mentor1Email, password: 'Password@123' });
    assert.equal(mentorLogin.status, 200);
    mentor1Token = mentorLogin.body.data.accessToken;
  });

  it('2. Creates and approves Mentor 2 for transfer & isolation tests', async () => {
    mentor2Email = `mentor2.${runTag}@edvance.test`;
    const regRes = await request(app)
      .post('/api/v1/auth/register/mentor')
      .send({
        fullName: 'Mentor Two',
        employeeId: `EMP2_${runTag}`,
        email: mentor2Email,
        phone: '9876543211',
        qualification: 'B.Tech IT',
        yearsOfExperience: 5,
        skills: ['TypeScript', 'PostgreSQL'],
        password: 'Password@123',
        confirmPassword: 'Password@123',
      });
    assert.equal(regRes.status, 201);
    mentor2ProfileId = regRes.body.data.mentorProfile.id;
    createdUserIds.push(regRes.body.data.user.id);
    createdMentorIds.push(mentor2ProfileId);

    const approveRes = await request(app)
      .post(`/api/v1/mentor-applications/${regRes.body.data.application.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    assert.equal(approveRes.status, 200);

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: mentor2Email, password: 'Password@123' });
    assert.equal(loginRes.status, 200);
    mentor2Token = loginRes.body.data.accessToken;
  });

  it('3. Assigns a student to Mentor 1 and enforces academic data isolation from Mentor 2', async () => {
    studentEmail = `student.${runTag}@edvance.test`;

    const createRes = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${mentor1Token}`)
      .send({
        fullName: 'Aarav Patel',
        email: studentEmail,
        phone: '9819010011',
        college: 'NIT Surathkal',
        degree: 'B.Tech',
        branch: 'CSE',
        graduationYear: 2027,
        skills: ['React'],
        temporaryPassword: 'Password@123',
      });

    assert.equal(createRes.status, 201);
    assoc1Id = createRes.body.data.association.id;
    studentProfileId = createRes.body.data.studentProfile.id;
    createdStudentIds.push(studentProfileId);
    createdUserIds.push(createRes.body.data.studentProfile.userId);

    const taskRes = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${mentor1Token}`)
      .send({
        associationIds: [assoc1Id],
        title: 'Build Todo App',
        description: 'Implement modular Todo application',
        weekNumber: 1,
        assignedDate: '2026-12-25',
        dueDate: '2027-01-01',
      });
    assert.equal(taskRes.status, 201);
    const taskId = taskRes.body.data.tasks[0].id;

    // Mentor 2 MUST be blocked from accessing Mentor 1's task or association
    const forbiddenTask = await request(app)
      .get(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${mentor2Token}`);
    assert.equal(forbiddenTask.status, 403);

    const forbiddenAssoc = await request(app)
      .get(`/api/v1/learning-paths/associations/${assoc1Id}`)
      .set('Authorization', `Bearer ${mentor2Token}`);
    assert.equal(forbiddenAssoc.status, 403);
  });

  it('4. Handles student profile change request where first mentor decision is final', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: studentEmail, password: 'Password@123' });
    assert.equal(loginRes.status, 200);
    studentToken = loginRes.body.data.accessToken;

    const reqChange = await request(app)
      .post('/api/v1/profile-changes')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        requestedCollege: 'IIT Bombay',
        reason: 'Campus transfer correction',
      });
    assert.equal(reqChange.status, 201);
    const changeId = reqChange.body.data.request.id;

    const firstDecision = await request(app)
      .post(`/api/v1/profile-changes/${changeId}/decision`)
      .set('Authorization', `Bearer ${mentor1Token}`)
      .send({ decision: 'APPROVED', decisionComment: 'Verified ID card' });
    assert.equal(firstDecision.status, 200);
    assert.equal(firstDecision.body.data.request.status, 'APPROVED');

    // Second decision must fail with 409 CONFLICT
    const secondDecision = await request(app)
      .post(`/api/v1/profile-changes/${changeId}/decision`)
      .set('Authorization', `Bearer ${mentor1Token}`)
      .send({ decision: 'REJECTED' });
    assert.equal(secondDecision.status, 409);
  });

  it('5. Transfers student from Mentor 1 to Mentor 2 with summary & preserves history', async () => {
    const initRes = await request(app)
      .post('/api/v1/transfers')
      .set('Authorization', `Bearer ${mentor1Token}`)
      .send({
        sourceAssociationId: assoc1Id,
        toMentorId: mentor2ProfileId,
        reason: 'Student switching to backend track',
        handoffNotes: 'Strong React fundamentals',
      });
    assert.equal(initRes.status, 201);
    const transferId = initRes.body.data.transfer.id;
    assert.ok(initRes.body.data.transfer.summary);

    const acceptRes = await request(app)
      .post(`/api/v1/transfers/${transferId}/accept`)
      .set('Authorization', `Bearer ${mentor2Token}`)
      .send();
    assert.equal(acceptRes.status, 200);
    assoc2Id = acceptRes.body.data.newAssociation.id;

    const oldAssoc = await prisma.mentorStudentAssociation.findUnique({ where: { id: assoc1Id } });
    assert.equal(oldAssoc.status, 'TRANSFERRED');

    const newAssoc = await prisma.mentorStudentAssociation.findUnique({ where: { id: assoc2Id } });
    assert.equal(newAssoc.status, 'ACTIVE');
  });

  it('6. Handles mentor deactivation request and direct admin deactivation cancelling pending request', async () => {
    const reqDeact = await request(app)
      .post('/api/v1/deactivation')
      .set('Authorization', `Bearer ${mentor1Token}`)
      .send({ reason: 'Sabbatical leave' });
    assert.equal(reqDeact.status, 201);
    const deactId = reqDeact.body.data.request.id;

    const directDeact = await request(app)
      .patch(`/api/v1/deactivation/mentors/${mentor1ProfileId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false, adminNotes: 'Approved sabbatical directly' });
    assert.equal(directDeact.status, 200);
    assert.equal(directDeact.body.data.mentor.isActive, false);

    const cancelledReq = await prisma.mentorDeactivationRequest.findUnique({
      where: { id: deactId },
    });
    assert.equal(cancelledReq.status, 'CANCELLED');
  });
});
