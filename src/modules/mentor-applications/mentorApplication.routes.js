import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middlewares/authenticate.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { uploadDocument } from '../../middlewares/upload.middleware.js';
import { idParamSchema } from '../../validators/common.validator.js';
import * as mentorApplicationController from './mentorApplication.controller.js';
import {
  approveApplicationSchema,
  listApplicationsSchema,
  reapplySchema,
  rejectApplicationSchema,
} from './mentorApplication.validation.js';

const router = Router();

router.post(
  '/reapply',
  uploadDocument.fields([{ name: 'resume', maxCount: 1 }]),
  validate(reapplySchema),
  mentorApplicationController.reapply
);

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', validate(listApplicationsSchema), mentorApplicationController.listApplications);
router.get('/:id', validate(idParamSchema), mentorApplicationController.getApplicationDetails);
router.post(
  '/:id/approve',
  validate(approveApplicationSchema),
  mentorApplicationController.approveApplication
);
router.post(
  '/:id/reject',
  validate(rejectApplicationSchema),
  mentorApplicationController.rejectApplication
);

export default router;
