import { z } from 'zod';
import { paginationQuerySchema, uuidSchema } from '../../validators/common.validator.js';

export const initiateTransferSchema = z.object({
  body: z.object({
    sourceAssociationId: uuidSchema,
    toMentorId: uuidSchema,
    reason: z.string().trim().min(5).max(1000),
    handoffNotes: z.string().trim().max(1000).optional(),
  }),
});

export const rejectTransferSchema = z.object({
  params: z.object({ id: uuidSchema }),
  body: z.object({
    rejectionReason: z.string().trim().min(5).max(1000),
  }),
});

export const listTransfersSchema = z.object({
  query: paginationQuerySchema.extend({
    status: z.enum(['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED']).optional(),
    direction: z.enum(['incoming', 'outgoing', 'all']).default('all'),
  }),
});
