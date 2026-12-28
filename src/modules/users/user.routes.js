import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middlewares/authenticate.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { idParamSchema } from '../../validators/common.validator.js';
import * as userController from './user.controller.js';
import {
  listUsersSchema,
  updateEmailSchema,
  updateMyProfileSchema,
  updateUserStatusSchema,
} from './user.validation.js';

const router = Router();

router.use(authenticate);

router.patch(
  '/me',
  authorize(ROLES.STUDENT, ROLES.MENTOR, ROLES.ADMIN),
  validate(updateMyProfileSchema),
  userController.updateMyProfile
);

router.patch(
  '/me/email',
  authorize(ROLES.STUDENT, ROLES.MENTOR, ROLES.ADMIN),
  validate(updateEmailSchema),
  userController.updateMyEmail
);

router.get('/', authorize(ROLES.ADMIN), validate(listUsersSchema), userController.listUsers);
router.get('/:id', authorize(ROLES.ADMIN), validate(idParamSchema), userController.getUserById);
router.patch(
  '/:id/status',
  authorize(ROLES.ADMIN),
  validate(updateUserStatusSchema),
  userController.updateUserStatus
);

export default router;
