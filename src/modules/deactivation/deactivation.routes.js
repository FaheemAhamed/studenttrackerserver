import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middlewares/authenticate.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { idParamSchema } from '../../validators/common.validator.js';
import * as deactivationController from './deactivation.controller.js';
import {
  decideDeactivationSchema,
  directMentorStatusSchema,
  listDeactivationsSchema,
  requestDeactivationSchema,
} from './deactivation.validation.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.MENTOR),
  validate(listDeactivationsSchema),
  deactivationController.listRequests
);

router.post(
  '/',
  authorize(ROLES.MENTOR),
  validate(requestDeactivationSchema),
  deactivationController.requestDeactivation
);

router.post(
  '/:id/withdraw',
  authorize(ROLES.MENTOR),
  validate(idParamSchema),
  deactivationController.withdrawRequest
);

router.post(
  '/:id/decision',
  authorize(ROLES.ADMIN),
  validate(decideDeactivationSchema),
  deactivationController.decideRequest
);

router.patch(
  '/mentors/:mentorId/status',
  authorize(ROLES.ADMIN),
  validate(directMentorStatusSchema),
  deactivationController.directUpdateStatus
);

router.get(
  '/mentors/:id/students',
  authorize(ROLES.ADMIN),
  validate(idParamSchema),
  deactivationController.listAffectedStudents
);

export default router;
