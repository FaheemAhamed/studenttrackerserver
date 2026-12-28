import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { assertAssociationAccess } from '../associations/association.service.js';
import * as auditService from './audit.service.js';

export const listAuditLogs = asyncHandler(async (req, res) => {
  const data = await auditService.listAuditLogs(req.validated.query);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Audit logs retrieved', data);
});

export const listAcademicHistory = asyncHandler(async (req, res) => {
  await assertAssociationAccess(req.user, req.validated.params.associationId, {
    allowStudent: true,
    allowAdmin: true,
  });

  const data = await auditService.listAcademicActivityHistory({
    associationId: req.validated.params.associationId,
    ...req.validated.query,
  });

  return ApiResponse.success(
    res,
    HTTP_STATUS.OK,
    'Academic activity history retrieved',
    data
  );
});
