import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middlewares/authenticate.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as securityController from './security.controller.js';
import { listSecurityEventsSchema } from './security.validation.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/events', validate(listSecurityEventsSchema), securityController.listSecurityEvents);

export default router;
