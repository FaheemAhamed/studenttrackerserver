import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as learningPathService from './learningPath.service.js';

export const createTemplate = asyncHandler(async (req, res) => {
  const template = await learningPathService.createTemplate(req.user.id, req.validated.body);
  return ApiResponse.success(
    res,
    HTTP_STATUS.CREATED,
    'Learning path template created',
    { template }
  );
});

export const listTemplates = asyncHandler(async (req, res) => {
  const data = await learningPathService.listTemplates(req.user.id, req.validated.query);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Learning path templates retrieved', data);
});

export const getTemplateById = asyncHandler(async (req, res) => {
  const template = await learningPathService.getTemplateById(req.user.id, req.validated.params.id);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Learning path template retrieved', { template });
});

export const updateTemplate = asyncHandler(async (req, res) => {
  const template = await learningPathService.updateTemplate(
    req.user.id,
    req.validated.params.id,
    req.validated.body
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Learning path template updated', { template });
});

export const duplicateTemplate = asyncHandler(async (req, res) => {
  const template = await learningPathService.duplicateTemplate(
    req.user.id,
    req.validated.params.id
  );
  return ApiResponse.success(
    res,
    HTTP_STATUS.CREATED,
    'Learning path template duplicated',
    { template }
  );
});

export const assignTemplate = asyncHandler(async (req, res) => {
  const studentPaths = await learningPathService.assignTemplateToStudents(
    req.user,
    req.validated.params.id,
    req.validated.body.assignments
  );
  return ApiResponse.success(
    res,
    HTTP_STATUS.CREATED,
    'Independent learning path instances assigned',
    { studentPaths }
  );
});

export const getStudentPathsByAssociation = asyncHandler(async (req, res) => {
  const paths = await learningPathService.getStudentLearningPathsForAssociation(
    req.user,
    req.validated.params.associationId
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Student learning paths retrieved', { paths });
});

export const updateTopicProgress = asyncHandler(async (req, res) => {
  const data = await learningPathService.updateTopicProgress(
    req.user,
    req.validated.params.topicId,
    req.validated.body.status
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Topic progress updated', data);
});
