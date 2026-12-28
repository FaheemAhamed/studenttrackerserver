import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middlewares/authenticate.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { uploadDocument } from '../../middlewares/upload.middleware.js';
import { idParamSchema } from '../../validators/common.validator.js';
import * as mentorController from './mentor.controller.js';
import {
  listMentorsSchema,
  mentorDashboardQuerySchema,
  updateMentorProfileSchema,
} from './mentor.validation.js';

const router = Router();

router.use(authenticate);

router.get('/me', authorize(ROLES.MENTOR), mentorController.getMyProfile);
router.patch(
  '/me',
  authorize(ROLES.MENTOR),
  uploadDocument.fields([
    { name: 'photo', maxCount: 1 },
    { name: 'resume', maxCount: 1 },
  ]),
  validate(updateMentorProfileSchema),
  mentorController.updateMyProfile
);
router.get(
  '/me/dashboard',
  authorize(ROLES.MENTOR),
  validate(mentorDashboardQuerySchema),
  mentorController.getMyDashboard
);
router.get('/me/progress', authorize(ROLES.MENTOR), mentorController.getMyProgressOverview);

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.MENTOR),
  validate(listMentorsSchema),
  mentorController.listMentors
);
router.get(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.MENTOR),
  validate(idParamSchema),
  mentorController.getMentorById
);

export default router;
