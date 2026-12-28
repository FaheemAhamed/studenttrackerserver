import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middlewares/authenticate.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { idParamSchema } from '../../validators/common.validator.js';
import * as associationController from './association.controller.js';
import {
  createAssociationSchema,
  listAssociationsSchema,
} from './association.validation.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.MENTOR, ROLES.STUDENT),
  validate(listAssociationsSchema),
  associationController.listAssociations
);

router.get(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.MENTOR, ROLES.STUDENT),
  validate(idParamSchema),
  associationController.getAssociationById
);

router.post(
  '/',
  authorize(ROLES.ADMIN),
  validate(createAssociationSchema),
  associationController.createAssociation
);

export default router;
