import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as adminService from './admin.service.js';

export const getDashboardAnalytics = asyncHandler(async (req, res) => {
  const analytics = await adminService.getAdminDashboardAnalytics(req.validated.query);
  return ApiResponse.success(
    res,
    HTTP_STATUS.OK,
    'Admin dashboard analytics retrieved',
    analytics
  );
});
