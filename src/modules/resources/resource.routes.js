import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middlewares/authenticate.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { uploadDocument } from '../../middlewares/upload.middleware.js';
import * as resourceController from './resource.controller.js';
import {
  assignResourceSchema,
  createResourceSchema,
  listResourcesSchema,
} from './resource.validation.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.MENTOR, ROLES.STUDENT),
  validate(listResourcesSchema),
  resourceController.listResources
);

router.post(
  '/',
  authorize(ROLES.MENTOR),
  uploadDocument.single('file'),
  validate(createResourceSchema),
  resourceController.createResource
);

router.post(
  '/:id/assign',
  authorize(ROLES.MENTOR),
  validate(assignResourceSchema),
  resourceController.assignResource
);

export default router;
