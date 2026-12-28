import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as securityService from './security.service.js';

export const listSecurityEvents = asyncHandler(async (req, res) => {
  const data = await securityService.listSecurityEvents(req.validated.query);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Security events retrieved', data);
});
