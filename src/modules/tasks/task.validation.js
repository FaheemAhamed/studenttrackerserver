import { z } from 'zod';
import { paginationQuerySchema, uuidSchema } from '../../validators/common.validator.js';

export const createWeeklyTaskSchema = z.object({
  body: z.object({
    associationIds: z.array(uuidSchema).min(1),
    studentPathId: uuidSchema.optional(),
    phaseId: uuidSchema.optional(),
    title: z.string().trim().min(2).max(200),
    description: z.string().trim().min(5).max(5000),
    weekNumber: z.coerce.number().int().min(1).max(104),
    difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).default('INTERMEDIATE'),
    assignedDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
    dueDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
    submissionType: z
      .enum(['TEXT', 'GITHUB_URL', 'FILE_UPLOAD', 'EXTERNAL_LINK'])
      .default('GITHUB_URL'),
    instructions: z.string().trim().max(3000).optional(),
    referenceLinks: z.string().trim().max(1000).optional(),
    isDraft: z.boolean().default(false),
  }),
});

export const updateWeeklyTaskSchema = z.object({
  params: z.object({ id: uuidSchema }),
  body: z.object({
    title: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().min(5).max(5000).optional(),
    weekNumber: z.coerce.number().int().min(1).max(104).optional(),
    difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
    dueDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
    submissionType: z.enum(['TEXT', 'GITHUB_URL', 'FILE_UPLOAD', 'EXTERNAL_LINK']).optional(),
    instructions: z.string().trim().max(3000).optional(),
    referenceLinks: z.string().trim().max(1000).optional(),
    status: z
      .enum(['NOT_STARTED', 'IN_PROGRESS', 'PENDING_REVIEW', 'NEEDS_REVISION', 'COMPLETED'])
      .optional(),
    isDraft: z.boolean().optional(),
  }),
});

export const listWeeklyTasksSchema = z.object({
  query: paginationQuerySchema.extend({
    associationId: uuidSchema.optional(),
    weekNumber: z.coerce.number().int().min(1).optional(),
    status: z
      .enum(['NOT_STARTED', 'IN_PROGRESS', 'PENDING_REVIEW', 'NEEDS_REVISION', 'COMPLETED'])
      .optional(),
  }),
});
