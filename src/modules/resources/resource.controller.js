import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as resourceService from './resource.service.js';

export const createResource = asyncHandler(async (req, res) => {
  const resource = await resourceService.createResource(
    req.user.id,
    req.validated.body,
    req.file
  );
  return ApiResponse.success(
    res,
    HTTP_STATUS.CREATED,
    'Learning resource created',
    { resource }
  );
});

export const listResources = asyncHandler(async (req, res) => {
  const data = await resourceService.listResources({
    actorUser: req.user,
    ...req.validated.query,
  });
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Learning resources retrieved', data);
});

export const assignResource = asyncHandler(async (req, res) => {
  const assignments = await resourceService.assignResource(
    req.user,
    req.validated.params.id,
    req.validated.body
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Resource assigned to student(s)', {
    assignments,
  });
});
