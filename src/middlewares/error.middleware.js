import multer from 'multer';
import { env } from '../config/env.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MESSAGES } from '../constants/messages.js';

export function errorMiddleware(err, _req, res, _next) {
  let statusCode = err.statusCode || HTTP_STATUS.INTERNAL_SERVER_ERROR;
  let message = err.message || MESSAGES.INTERNAL_ERROR;
  let errors = err.errors || [];

  if (err instanceof multer.MulterError) {
    statusCode = HTTP_STATUS.BAD_REQUEST;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Uploaded file exceeds maximum allowed size' : err.message;
  } else if (err.code === 'P2002') {
    statusCode = HTTP_STATUS.CONFLICT;
    const targets = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'field';
    message = `Duplicate value for unique ${targets}`;
  } else if (err.code === 'P2025') {
    statusCode = HTTP_STATUS.NOT_FOUND;
    message = MESSAGES.NOT_FOUND;
  } else if (err.code === 'P2003') {
    statusCode = HTTP_STATUS.BAD_REQUEST;
    message = 'Referenced record does not exist or cannot be removed due to existing dependencies';
  }

  if (statusCode >= 500 && env.NODE_ENV === 'production') {
    message = MESSAGES.INTERNAL_ERROR;
    errors = [];
  }

  if (env.NODE_ENV === 'development' && statusCode >= 500) {
    console.error('[Error]', err);
  }

  return res.status(statusCode).json({
    success: false,
    message,
    errors,
  });
}
