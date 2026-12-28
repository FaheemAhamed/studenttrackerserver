import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middlewares/authenticate.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as adminController from './admin.controller.js';
import { dashboardQuerySchema } from './admin.validation.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get(
  '/dashboard',
  validate(dashboardQuerySchema),
  adminController.getDashboardAnalytics
);

export default router;
