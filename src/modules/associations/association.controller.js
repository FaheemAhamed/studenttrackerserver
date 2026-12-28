import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as associationService from './association.service.js';

export const listAssociations = asyncHandler(async (req, res) => {
  const data = await associationService.listAssociations({
    actorUser: req.user,
    ...req.validated.query,
  });
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Associations retrieved successfully', data);
});

export const getAssociationById = asyncHandler(async (req, res) => {
  const association = await associationService.assertAssociationAccess(
    req.user,
    req.validated.params.id
  );
  return ApiResponse.success(res, HTTP_STATUS.OK, 'Association retrieved successfully', {
    association,
  });
});

export const createAssociation = asyncHandler(async (req, res) => {
  const association = await associationService.createAssociationByAdmin(
    req.user.id,
    req.validated.body
  );
  return ApiResponse.success(
    res,
    HTTP_STATUS.CREATED,
    'Mentor-student association created',
    { association }
  );
});
