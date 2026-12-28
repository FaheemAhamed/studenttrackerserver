import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middlewares/authenticate.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { uploadDocument } from '../../middlewares/upload.middleware.js';
import * as submissionController from './submission.controller.js';
import {
  submissionIdParamSchema,
  submitTaskSchema,
} from './submission.validation.js';

const router = Router();

router.use(authenticate);

router.post(
  '/tasks/:taskId',
  authorize(ROLES.STUDENT),
  uploadDocument.single('file'),
  validate(submitTaskSchema),
  submissionController.submitTask
);

router.get(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.MENTOR, ROLES.STUDENT),
  validate(submissionIdParamSchema),
  submissionController.getSubmission
);

export default router;
