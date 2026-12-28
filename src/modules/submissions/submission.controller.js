import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as submissionService from './submission.service.js';

export const submitTask = asyncHandler(async (req, res) => {
  const data = await submissionService.submitTaskWork(
    req.user,
    req.validated.params.taskId,
    req.validated.body,
    req.file
  );
  return ApiResponse.success(
    res,
    HTTP_STATUS.CREATED,
    'Task submission recorded successfully',
    data
  );
});

export const getSubmission = asyncHandler(async (req, res) => {
  const submission = await submissionService.getSubmissionById(
    req.user,
    req.validated.params.id
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Submission retrieved', { submission });
});
