import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middlewares/authenticate.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import * as batchController from './batch.controller.js';
import {
  createBatchSchema,
  listBatchesSchema,
  updateBatchSchema,
} from './batch.validation.js';

const router = Router();

router.use(authenticate);

router.get('/me', authorize(ROLES.MENTOR), batchController.getMyBatch);
router.get('/', authorize(ROLES.ADMIN), validate(listBatchesSchema), batchController.listBatches);
router.post(
  '/',
  authorize(ROLES.ADMIN, ROLES.MENTOR),
  validate(createBatchSchema),
  batchController.createBatch
);
router.patch(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.MENTOR),
  validate(updateBatchSchema),
  batchController.updateBatch
);

export default router;
