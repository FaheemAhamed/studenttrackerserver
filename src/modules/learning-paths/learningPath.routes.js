import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middlewares/authenticate.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { idParamSchema } from '../../validators/common.validator.js';
import * as learningPathController from './learningPath.controller.js';
import {
  assignLearningPathSchema,
  associationIdParamSchema,
  createTemplateSchema,
  listTemplatesSchema,
  updateTemplateSchema,
  updateTopicProgressSchema,
} from './learningPath.validation.js';

const router = Router();

router.use(authenticate);

router.get(
  '/templates',
  authorize(ROLES.MENTOR),
  validate(listTemplatesSchema),
  learningPathController.listTemplates
);
router.post(
  '/templates',
  authorize(ROLES.MENTOR),
  validate(createTemplateSchema),
  learningPathController.createTemplate
);
router.get(
  '/templates/:id',
  authorize(ROLES.MENTOR),
  validate(idParamSchema),
  learningPathController.getTemplateById
);
router.patch(
  '/templates/:id',
  authorize(ROLES.MENTOR),
  validate(updateTemplateSchema),
  learningPathController.updateTemplate
);
router.post(
  '/templates/:id/duplicate',
  authorize(ROLES.MENTOR),
  validate(idParamSchema),
  learningPathController.duplicateTemplate
);
router.post(
  '/templates/:id/assign',
  authorize(ROLES.MENTOR),
  validate(assignLearningPathSchema),
  learningPathController.assignTemplate
);

router.get(
  '/associations/:associationId',
  authorize(ROLES.ADMIN, ROLES.MENTOR, ROLES.STUDENT),
  validate(associationIdParamSchema),
  learningPathController.getStudentPathsByAssociation
);

router.patch(
  '/topics/:topicId/progress',
  authorize(ROLES.MENTOR, ROLES.STUDENT),
  validate(updateTopicProgressSchema),
  learningPathController.updateTopicProgress
);

export default router;
