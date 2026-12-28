import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as authService from './auth.service.js';

function getRequestMeta(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || null,
  };
}

export const registerMentor = asyncHandler(async (req, res) => {
  const data = await authService.registerMentor(req.validated.body, req.files, getRequestMeta(req));
  return ApiResponse.success(
    res,
    HTTP_STATUS.CREATED,
    'Mentor registration submitted and awaiting administrator approval',
    data
  );
});

export const login = asyncHandler(async (req, res) => {
  const data = await authService.login(req.validated.body, getRequestMeta(req));
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Signed in successfully', data);
});

export const refreshToken = asyncHandler(async (req, res) => {
  const data = await authService.refreshToken(
    req.validated.body.refreshToken,
    getRequestMeta(req)
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Session refreshed', data);
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logout(
    {
      userId: req.user.id,
      accessPayload: req.tokenPayload,
      refreshToken: req.body?.refreshToken,
    },
    getRequestMeta(req)
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, MESSAGES.LOGOUT_SUCCESS);
});

export const forgotPassword = asyncHandler(async (req, res) => {
  await authService.requestPasswordReset(req.validated.body.email, getRequestMeta(req));
  return ApiResponse.success(res, HTTP_STATUS.OK, MESSAGES.FORGOT_PASSWORD_GENERIC);
});

export const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.validated.body, getRequestMeta(req));
  return ApiResponse.success(res, HTTP_STATUS.OK, MESSAGES.PASSWORD_RESET_SUCCESS);
});

export const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.user.id, req.validated.body, getRequestMeta(req));
  return ApiResponse.success(res, HTTP_STATUS.OK, MESSAGES.PASSWORD_CHANGED);
});

export const getMe = asyncHandler(async (req, res) => {
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Current user retrieved', {
    user: req.user,
  });
});
