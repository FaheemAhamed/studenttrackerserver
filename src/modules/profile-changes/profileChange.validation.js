import { z } from 'zod';
import { paginationQuerySchema, uuidSchema } from '../../validators/common.validator.js';

export const requestProfileChangeSchema = z.object({
  body: z
    .object({
      requestedCollege: z.string().trim().max(150).optional(),
      requestedDegree: z.string().trim().max(100).optional(),
      requestedBranch: z.string().trim().max(120).optional(),
      requestedGradYear: z.coerce.number().int().min(1980).max(2040).optional(),
      reason: z.string().trim().max(1000).optional(),
    })
    .refine(
      (data) =>
        data.requestedCollege !== undefined ||
        data.requestedDegree !== undefined ||
        data.requestedBranch !== undefined ||
        data.requestedGradYear !== undefined,
      { message: 'At least one institutional field must be provided' }
    ),
});

export const decideProfileChangeSchema = z.object({
  params: z.object({ id: uuidSchema }),
  body: z.object({
    decision: z.enum(['APPROVED', 'REJECTED']),
    decisionComment: z.string().trim().max(1000).optional(),
  }),
});

export const listProfileChangesSchema = z.object({
  query: paginationQuerySchema.extend({
    status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
  }),
});
