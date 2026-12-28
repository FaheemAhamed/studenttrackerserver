import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as transferService from './transfer.service.js';

export const initiateTransfer = asyncHandler(async (req, res) => {
  const transfer = await transferService.initiateTransfer(req.user, req.validated.body);
  return ApiResponse.success(
    res,
    HTTP_STATUS.CREATED,
    'Student transfer request initiated',
    { transfer }
  );
});

export const acceptTransfer = asyncHandler(async (req, res) => {
  const data = await transferService.acceptTransfer(req.user, req.validated.params.id);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Student transfer accepted', data);
});

export const rejectTransfer = asyncHandler(async (req, res) => {
  const transfer = await transferService.rejectTransfer(
    req.user,
    req.validated.params.id,
    req.validated.body.rejectionReason
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Student transfer rejected', { transfer });
});

export const cancelTransfer = asyncHandler(async (req, res) => {
  const transfer = await transferService.cancelTransfer(req.user, req.validated.params.id);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Student transfer cancelled', { transfer });
});

export const listTransfers = asyncHandler(async (req, res) => {
  const data = await transferService.listTransfers({
    actorUser: req.user,
    ...req.validated.query,
  });
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Transfer requests retrieved', data);
});
