import { z } from 'zod';
import { paginationQuerySchema, uuidSchema } from '../../validators/common.validator.js';

export const listAuditLogsSchema = z.object({
  query: paginationQuerySchema.extend({
    actorId: uuidSchema.optional(),
    entityType: z.string().trim().optional(),
  }),
});

export const listAcademicHistorySchema = z.object({
  params: z.object({ associationId: uuidSchema }),
  query: paginationQuerySchema.extend({
    activityType: z
      .enum([
        'PATH_ASSIGNED',
        'PATH_ARCHIVED',
        'PHASE_COMPLETED',
        'TOPIC_COMPLETED',
        'TASK_ASSIGNED',
        'DUE_DATE_CHANGED',
        'TASK_SUBMITTED',
        'TASK_COMPLETED',
        'REVISION_REQUESTED',
        'STUDENT_TRANSFERRED',
      ])
      .optional(),
    weekNumber: z.coerce.number().int().min(1).optional(),
    fromDate: z.string().optional(),
    toDate: z.string().optional(),
  }),
});
