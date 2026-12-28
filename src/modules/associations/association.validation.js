import { z } from 'zod';
import { paginationQuerySchema, uuidSchema } from '../../validators/common.validator.js';

export const listAssociationsSchema = z.object({
  query: paginationQuerySchema.extend({
    status: z.enum(['ACTIVE', 'TRANSFERRED', 'INACTIVE']).optional(),
  }),
});

export const createAssociationSchema = z.object({
  body: z.object({
    mentorId: uuidSchema,
    studentId: uuidSchema,
  }),
});
