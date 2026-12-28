import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as userService from './user.service.js';

export const listUsers = asyncHandler(async (req, res) => {
  const data = await userService.listUsers(req.validated.query);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Users retrieved successfully', data);
});

export const getUserById = asyncHandler(async (req, res) => {
  const data = await userService.getUserById(req.validated.params.id);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'User retrieved successfully', { user: data });
});

export const updateMyEmail = asyncHandler(async (req, res) => {
  const user = await userService.updateEmail(req.user.id, req.validated.body.email);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Email updated successfully', { user });
});

export const updateMyProfile = asyncHandler(async (req, res) => {
  const user = await userService.updateMyProfile(req.user.id, req.validated.body);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Profile updated successfully', { user });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await userService.updateUserActiveStatus(
    req.user.id,
    req.validated.params.id,
    req.validated.body.isActive
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'User status updated', { user });
});
