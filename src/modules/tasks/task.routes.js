import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middlewares/authenticate.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { idParamSchema } from '../../validators/common.validator.js';
import * as taskController from './task.controller.js';
import {
  createWeeklyTaskSchema,
  listWeeklyTasksSchema,
  updateWeeklyTaskSchema,
} from './task.validation.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.MENTOR, ROLES.STUDENT),
  validate(listWeeklyTasksSchema),
  taskController.listTasks
);

router.post(
  '/',
  authorize(ROLES.MENTOR),
  validate(createWeeklyTaskSchema),
  taskController.createTasks
);

router.get(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.MENTOR, ROLES.STUDENT),
  validate(idParamSchema),
  taskController.getTaskById
);

router.patch(
  '/:id',
  authorize(ROLES.MENTOR, ROLES.STUDENT),
  validate(updateWeeklyTaskSchema),
  taskController.updateTask
);

export default router;
