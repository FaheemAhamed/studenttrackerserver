import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as batchService from './batch.service.js';

export const createBatch = asyncHandler(async (req, res) => {
  const batch = await batchService.createBatch(req.user, req.validated.body);
  return ApiResponse.success(res, HTTP_STATUS.CREATED, 'Batch created successfully', { batch });
});

export const getMyBatch = asyncHandler(async (req, res) => {
  const batch = await batchService.getMyBatch(req.user.id);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Batch retrieved successfully', { batch });
});

export const listBatches = asyncHandler(async (req, res) => {
  const data = await batchService.listBatches(req.validated.query);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Batches retrieved successfully', data);
});

export const updateBatch = asyncHandler(async (req, res) => {
  const batch = await batchService.updateBatch(
    req.user,
    req.validated.params.id,
    req.validated.body
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Batch updated successfully', { batch });
});
