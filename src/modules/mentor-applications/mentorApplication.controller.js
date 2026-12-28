import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as mentorApplicationService from './mentorApplication.service.js';

export const listApplications = asyncHandler(async (req, res) => {
  const data = await mentorApplicationService.listApplications(req.validated.query);
  return ApiResponse.success(
    res,
    HTTP_STATUS.OK,
    'Mentor applications retrieved successfully',
    data
  );
});

export const getApplicationDetails = asyncHandler(async (req, res) => {
  const application = await mentorApplicationService.getApplicationDetails(req.validated.params.id);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Application details retrieved', { application });
});

export const approveApplication = asyncHandler(async (req, res) => {
  const application = await mentorApplicationService.approveApplication(
    req.user.id,
    req.validated.params.id,
    req.validated.body
  );
  return ApiResponse.success(
    res,
    HTTP_STATUS.OK,
    'Mentor approved successfully. Notification email dispatched.',
    { application }
  );
});

export const rejectApplication = asyncHandler(async (req, res) => {
  const application = await mentorApplicationService.rejectApplication(
    req.user.id,
    req.validated.params.id,
    req.validated.body.reason
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Mentor application rejected', { application });
});

export const reapply = asyncHandler(async (req, res) => {
  const application = await mentorApplicationService.reapplyMentorApplication(
    req.validated.body,
    req.files
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Application resubmitted for review', {
    application,
  });
});
