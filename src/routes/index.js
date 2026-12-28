import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { redis } from '../config/redis.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ApiResponse } from '../utils/ApiResponse.js';

import authRoutes from '../modules/auth/auth.routes.js';
import userRoutes from '../modules/users/user.routes.js';
import studentRoutes from '../modules/students/student.routes.js';
import mentorRoutes from '../modules/mentors/mentor.routes.js';
import mentorApplicationRoutes from '../modules/mentor-applications/mentorApplication.routes.js';
import batchRoutes from '../modules/batches/batch.routes.js';
import associationRoutes from '../modules/associations/association.routes.js';
import transferRoutes from '../modules/transfers/transfer.routes.js';
import learningPathRoutes from '../modules/learning-paths/learningPath.routes.js';
import taskRoutes from '../modules/tasks/task.routes.js';
import submissionRoutes from '../modules/submissions/submission.routes.js';
import evaluationRoutes from '../modules/evaluations/evaluation.routes.js';
import resourceRoutes from '../modules/resources/resource.routes.js';
import profileChangeRoutes from '../modules/profile-changes/profileChange.routes.js';
import deactivationRoutes from '../modules/deactivation/deactivation.routes.js';
import adminRoutes from '../modules/admin/admin.routes.js';
import securityRoutes from '../modules/security/security.routes.js';
import auditRoutes from '../modules/audit/audit.routes.js';

const router = Router();

router.get('/health', async (_req, res) => {
  let dbStatus = 'disconnected';
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbStatus = 'connected';
  } catch {
    dbStatus = 'error';
  }

  return ApiResponse.success(res, HTTP_STATUS.OK, 'Edvance API healthy', {
    uptimeSeconds: Math.floor(process.uptime()),
    database: dbStatus,
    redis: redis.status,
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/students', studentRoutes);
router.use('/mentors', mentorRoutes);
router.use('/mentor-applications', mentorApplicationRoutes);
router.use('/batches', batchRoutes);
router.use('/associations', associationRoutes);
router.use('/transfers', transferRoutes);
router.use('/learning-paths', learningPathRoutes);
router.use('/tasks', taskRoutes);
router.use('/submissions', submissionRoutes);
router.use('/evaluations', evaluationRoutes);
router.use('/resources', resourceRoutes);
router.use('/profile-changes', profileChangeRoutes);
router.use('/deactivation', deactivationRoutes);
router.use('/admin', adminRoutes);
router.use('/security', securityRoutes);
router.use('/audit', auditRoutes);

export default router;
