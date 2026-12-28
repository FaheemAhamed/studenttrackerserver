import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as evaluationService from './evaluation.service.js';

export const evaluateSubmission = asyncHandler(async (req, res) => {
  const data = await evaluationService.evaluateSubmission(
    req.user,
    req.validated.params.submissionId,
    req.validated.body
  );
  return ApiResponse.success(res, HTTP_STATUS.CREATED, 'Evaluation recorded successfully', data);
});
