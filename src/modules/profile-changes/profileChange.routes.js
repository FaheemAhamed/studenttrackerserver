import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middlewares/authenticate.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as profileChangeController from './profileChange.controller.js';
import {
  decideProfileChangeSchema,
  listProfileChangesSchema,
  requestProfileChangeSchema,
} from './profileChange.validation.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.MENTOR, ROLES.STUDENT),
  validate(listProfileChangesSchema),
  profileChangeController.listChanges
);

router.post(
  '/',
  authorize(ROLES.STUDENT),
  validate(requestProfileChangeSchema),
  profileChangeController.requestChange
);

router.post(
  '/:id/decision',
  authorize(ROLES.MENTOR),
  validate(decideProfileChangeSchema),
  profileChangeController.decideChange
);

export default router;
