import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as studentService from './student.service.js';

export const createStudent = asyncHandler(async (req, res) => {
  const data = await studentService.registerStudentForMentor(req.user.id, req.validated.body);
  return ApiResponse.success(
    res,
    HTTP_STATUS.CREATED,
    data.createdNewUser
      ? 'Student created and associated successfully'
      : 'Existing student associated with your batch',
    data
  );
});

export const bulkImportStudents = asyncHandler(async (req, res) => {
  const data = await studentService.bulkImportStudentsForMentor(
    req.user.id,
    req.validated.body.students
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Bulk import processed', data);
});

export const listStudents = asyncHandler(async (req, res) => {
  const data = await studentService.listStudents({
    actorUser: req.user,
    ...req.validated.query,
  });
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Students retrieved successfully', data);
});

export const getStudentDetails = asyncHandler(async (req, res) => {
  const student = await studentService.getStudentDetails(req.user, req.validated.params.id);
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Student details retrieved', { student });
});

export const updateMyProfile = asyncHandler(async (req, res) => {
  const profile = await studentService.updatePermittedStudentProfile(
    req.user.id,
    req.validated.body,
    req.file
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Student profile updated', { profile });
});

export const mentorUpdateStudent = asyncHandler(async (req, res) => {
  const student = await studentService.mentorUpdateStudent(
    req.user,
    req.validated.params.id,
    req.validated.body
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Student record updated', { student });
});
