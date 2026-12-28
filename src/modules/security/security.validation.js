import { z } from 'zod';
import { paginationQuerySchema, uuidSchema } from '../../validators/common.validator.js';

export const listSecurityEventsSchema = z.object({
  query: paginationQuerySchema.extend({
    userId: uuidSchema.optional(),
    eventType: z
      .enum([
        'LOGIN_SUCCESS',
        'LOGIN_FAILED',
        'LOGOUT',
        'TOKEN_REFRESHED',
        'PASSWORD_RESET_REQUESTED',
        'PASSWORD_RESET_COMPLETED',
        'PASSWORD_CHANGED',
        'UNAUTHORIZED_ACCESS_ATTEMPT',
        'ACCOUNT_STATUS_CHANGED',
      ])
      .optional(),
  }),
});
