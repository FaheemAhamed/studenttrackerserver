import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as mentorService from './mentor.service.js';

export const listMentors = asyncHandler(async (req, res) => {
  const data = await mentorService.listMentors(req.validated.query);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Mentors retrieved successfully', data);
});

export const getMentorById = asyncHandler(async (req, res) => {
  const mentor = await mentorService.getMentorById(req.validated.params.id);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Mentor retrieved successfully', { mentor });
});

export const getMyProfile = asyncHandler(async (req, res) => {
  const mentor = await mentorService.getMyMentorProfile(req.user.id);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Mentor profile retrieved', { mentor });
});

export const updateMyProfile = asyncHandler(async (req, res) => {
  const mentor = await mentorService.updateMyMentorProfile(
    req.user.id,
    req.validated.body,
    req.files
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Mentor profile updated', { mentor });
});

export const getMyDashboard = asyncHandler(async (req, res) => {
  const dashboard = await mentorService.getMentorDashboardAnalytics(
    req.user.id,
    req.validated.query
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Mentor dashboard analytics retrieved', dashboard);
});

export const getMyProgressOverview = asyncHandler(async (req, res) => {
  const progress = await mentorService.getMentorProgressOverview(req.user.id);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Mentor progress overview retrieved', progress);
});
