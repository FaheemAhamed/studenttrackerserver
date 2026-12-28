import { z } from 'zod';
import { uuidSchema } from '../../validators/common.validator.js';

export const evaluateSubmissionSchema = z.object({
  params: z.object({ submissionId: uuidSchema }),
  body: z
    .object({
      decision: z.enum(['APPROVED', 'NEEDS_REVISION']),
      feedback: z.string().trim().max(3000).optional(),
      notes: z.string().trim().max(2000).optional(),
    })
    .refine(
      (data) => data.decision !== 'NEEDS_REVISION' || Boolean(data.feedback && data.feedback.trim()),
      {
        path: ['feedback'],
        message: 'Feedback is required when requesting a revision',
      }
    ),
});
