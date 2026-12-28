import { z } from 'zod';
import { paginationQuerySchema, uuidSchema } from '../../validators/common.validator.js';

export const createBatchSchema = z.object({
  body: z.object({
    mentorId: uuidSchema.optional(),
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(500).optional(),
  }),
});

export const updateBatchSchema = z.object({
  params: z.object({ id: uuidSchema }),
  body: z.object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(500).optional(),
    isActive: z.boolean().optional(),
  }),
});

export const listBatchesSchema = z.object({
  query: paginationQuerySchema,
});
