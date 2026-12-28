import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middlewares/authenticate.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as evaluationController from './evaluation.controller.js';
import { evaluateSubmissionSchema } from './evaluation.validation.js';

const router = Router();

router.use(authenticate, authorize(ROLES.MENTOR));

router.post(
  '/submissions/:submissionId',
  validate(evaluateSubmissionSchema),
  evaluationController.evaluateSubmission
);

export default router;
