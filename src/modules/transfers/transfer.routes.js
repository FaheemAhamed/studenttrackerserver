import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middlewares/authenticate.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { idParamSchema } from '../../validators/common.validator.js';
import * as transferController from './transfer.controller.js';
import {
  initiateTransferSchema,
  listTransfersSchema,
  rejectTransferSchema,
} from './transfer.validation.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.MENTOR),
  validate(listTransfersSchema),
  transferController.listTransfers
);

router.post(
  '/',
  authorize(ROLES.ADMIN, ROLES.MENTOR),
  validate(initiateTransferSchema),
  transferController.initiateTransfer
);

router.post(
  '/:id/accept',
  authorize(ROLES.MENTOR),
  validate(idParamSchema),
  transferController.acceptTransfer
);

router.post(
  '/:id/reject',
  authorize(ROLES.MENTOR),
  validate(rejectTransferSchema),
  transferController.rejectTransfer
);

router.post(
  '/:id/cancel',
  authorize(ROLES.ADMIN, ROLES.MENTOR),
  validate(idParamSchema),
  transferController.cancelTransfer
);

export default router;
