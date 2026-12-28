import multer from 'multer';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ApiError } from '../utils/ApiError.js';

const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DOCUMENT_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'text/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/zip',
]);

export function createUploadMiddleware({
  allowedMimeTypes = DOCUMENT_MIME_TYPES,
  maxSizeBytes = 5 * 1024 * 1024,
} = {}) {
  const storage = multer.memoryStorage();

  const fileFilter = (_req, file, cb) => {
    if (!allowedMimeTypes.has(file.mimetype)) {
      return cb(
        new ApiError(
          HTTP_STATUS.BAD_REQUEST,
          `Unsupported file type: ${file.mimetype}`
        )
      );
    }
    return cb(null, true);
  };

  return multer({
    storage,
    fileFilter,
    limits: {
      fileSize: maxSizeBytes,
      files: 5,
    },
  });
}

export const uploadProfilePhoto = createUploadMiddleware({
  allowedMimeTypes: IMAGE_MIME_TYPES,
  maxSizeBytes: 2 * 1024 * 1024,
});

export const uploadDocument = createUploadMiddleware({
  allowedMimeTypes: DOCUMENT_MIME_TYPES,
  maxSizeBytes: 5 * 1024 * 1024,
});
