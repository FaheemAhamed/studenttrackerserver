import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middlewares/authenticate.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as auditController from './audit.controller.js';
import {
  listAcademicHistorySchema,
  listAuditLogsSchema,
} from './audit.validation.js';

const router = Router();

router.use(authenticate);

router.get(
  '/logs',
  authorize(ROLES.ADMIN),
  validate(listAuditLogsSchema),
  auditController.listAuditLogs
);

router.get(
  '/academic-history/:associationId',
  authorize(ROLES.ADMIN, ROLES.MENTOR, ROLES.STUDENT),
  validate(listAcademicHistorySchema),
  auditController.listAcademicHistory
);

export default router;
