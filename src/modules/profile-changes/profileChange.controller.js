import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as profileChangeService from './profileChange.service.js';

export const requestChange = asyncHandler(async (req, res) => {
  const request = await profileChangeService.createProfileChangeRequest(
    req.user.id,
    req.validated.body
  );
  return ApiResponse.success(
    res,
    HTTP_STATUS.CREATED,
    'Profile change request submitted for mentor approval',
    { request }
  );
});

export const decideChange = asyncHandler(async (req, res) => {
  const request = await profileChangeService.decideProfileChangeRequest(
    req.user.id,
    req.validated.params.id,
    req.validated.body
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Profile change request decided', { request });
});

export const listChanges = asyncHandler(async (req, res) => {
  const data = await profileChangeService.listProfileChangeRequests({
    actorUser: req.user,
    ...req.validated.query,
  });
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Profile change requests retrieved', data);
});
