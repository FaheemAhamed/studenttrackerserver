import { z } from 'zod';
import { paginationQuerySchema, uuidSchema } from '../../validators/common.validator.js';

export const requestDeactivationSchema = z.object({
  body: z.object({
    reason: z.string().trim().min(5, 'Deactivation reason is required').max(1500),
  }),
});

export const decideDeactivationSchema = z.object({
  params: z.object({ id: uuidSchema }),
  body: z.object({
    decision: z.enum(['APPROVED', 'REJECTED']),
    adminNotes: z.string().trim().max(1500).optional(),
  }),
});

export const directMentorStatusSchema = z.object({
  params: z.object({ mentorId: uuidSchema }),
  body: z.object({
    isActive: z.boolean(),
    adminNotes: z.string().trim().max(1500).optional(),
  }),
});

export const listDeactivationsSchema = z.object({
  query: paginationQuerySchema.extend({
    status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN', 'CANCELLED']).optional(),
  }),
});
