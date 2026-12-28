import { z } from 'zod';
import { uuidSchema } from '../../validators/common.validator.js';

export const submitTaskSchema = z.object({
  params: z.object({ taskId: uuidSchema }),
  body: z.object({
    summary: z.string().trim().max(3000).optional(),
    repoUrl: z.string().trim().url().optional().or(z.literal('')),
    externalUrl: z.string().trim().url().optional().or(z.literal('')),
    studentNotes: z.string().trim().max(2000).optional(),
  }),
});

export const submissionIdParamSchema = z.object({
  params: z.object({ id: uuidSchema }),
});
