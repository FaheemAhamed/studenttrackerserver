import { z } from 'zod';
import { paginationQuerySchema, uuidSchema } from '../../validators/common.validator.js';

export const createResourceSchema = z.object({
  body: z.object({
    title: z.string().trim().min(2).max(200),
    description: z.string().trim().max(2000).optional(),
    category: z.string().trim().min(2).max(100),
    domain: z.string().trim().min(2).max(120),
    resourceType: z
      .enum(['DOCUMENTATION', 'STARTER_REPO', 'VIDEO', 'PDF', 'ARTICLE', 'EXERCISE'])
      .default('ARTICLE'),
    externalUrl: z.string().trim().url().optional().or(z.literal('')),
  }),
});

export const listResourcesSchema = z.object({
  query: paginationQuerySchema.extend({
    category: z.string().trim().optional(),
    domain: z.string().trim().optional(),
  }),
});

export const assignResourceSchema = z.object({
  params: z.object({ id: uuidSchema }),
  body: z.object({
    associationIds: z.array(uuidSchema).min(1),
    notes: z.string().trim().max(1000).optional(),
  }),
});
