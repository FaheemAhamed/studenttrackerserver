import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middlewares/authenticate.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { uploadProfilePhoto } from '../../middlewares/upload.middleware.js';
import { idParamSchema } from '../../validators/common.validator.js';
import * as studentController from './student.controller.js';
import {
  bulkCreateStudentsSchema,
  createStudentSchema,
  listStudentsSchema,
  mentorUpdateStudentSchema,
  updatePermittedProfileSchema,
} from './student.validation.js';

const router = Router();

router.use(authenticate);

router.patch(
  '/me/profile',
  authorize(ROLES.STUDENT),
  uploadProfilePhoto.single('photo'),
  validate(updatePermittedProfileSchema),
  studentController.updateMyProfile
);

router.post(
  '/',
  authorize(ROLES.MENTOR),
  validate(createStudentSchema),
  studentController.createStudent
);

router.post(
  '/bulk',
  authorize(ROLES.MENTOR),
  validate(bulkCreateStudentsSchema),
  studentController.bulkImportStudents
);

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.MENTOR),
  validate(listStudentsSchema),
  studentController.listStudents
);

router.get(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.MENTOR, ROLES.STUDENT),
  validate(idParamSchema),
  studentController.getStudentDetails
);

router.patch(
  '/:id',
  authorize(ROLES.MENTOR),
  validate(mentorUpdateStudentSchema),
  studentController.mentorUpdateStudent
);

export default router;
