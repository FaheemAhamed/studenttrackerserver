import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as taskService from './task.service.js';

export const createTasks = asyncHandler(async (req, res) => {
  const tasks = await taskService.createWeeklyTasks(req.user, req.validated.body);
  return ApiResponse.success(
    res,
    HTTP_STATUS.CREATED,
    'Weekly task(s) assigned successfully',
    { tasks }
  );
});

export const listTasks = asyncHandler(async (req, res) => {
  const data = await taskService.listWeeklyTasks({
    actorUser: req.user,
    ...req.validated.query,
  });
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Weekly tasks retrieved', data);
});

export const getTaskById = asyncHandler(async (req, res) => {
  const task = await taskService.getWeeklyTaskById(req.user, req.validated.params.id);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Weekly task retrieved', { task });
});

export const updateTask = asyncHandler(async (req, res) => {
  const task = await taskService.updateWeeklyTask(
    req.user,
    req.validated.params.id,
    req.validated.body
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Weekly task updated', { task });
});
