import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as deactivationService from './deactivation.service.js';

export const requestDeactivation = asyncHandler(async (req, res) => {
  const request = await deactivationService.requestDeactivation(
    req.user.id,
    req.validated.body.reason
  );
  return ApiResponse.success(res, HTTP_STATUS.CREATED, 'Deactivation request submitted', {
    request,
  });
});

export const withdrawRequest = asyncHandler(async (req, res) => {
  const request = await deactivationService.withdrawDeactivationRequest(
    req.user.id,
    req.validated.params.id
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Deactivation request withdrawn', {
    request,
  });
});

export const decideRequest = asyncHandler(async (req, res) => {
  const request = await deactivationService.decideDeactivationRequest(
    req.user.id,
    req.validated.params.id,
    req.validated.body
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Deactivation request processed', { request });
});

export const directUpdateStatus = asyncHandler(async (req, res) => {
  const mentor = await deactivationService.directUpdateMentorStatus(
    req.user.id,
    req.validated.params.mentorId,
    req.validated.body
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Mentor active status updated', { mentor });
});

export const listRequests = asyncHandler(async (req, res) => {
  const data = await deactivationService.listDeactivationRequests({
    actorUser: req.user,
    ...req.validated.query,
  });
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Deactivation requests retrieved', data);
});

export const listAffectedStudents = asyncHandler(async (req, res) => {
  const associations = await deactivationService.listAffectedStudents(req.validated.params.id);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Active student associations retrieved', {
    associations,
  });
});
