import { z } from 'zod';
import { paginationQuerySchema, uuidSchema } from '../../validators/common.validator.js';

export const listUsersSchema = z.object({
  query: paginationQuerySchema.extend({
    role: z.enum(['ADMIN', 'MENTOR', 'STUDENT']).optional(),
    isActive: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  }),
});

export const updateUserStatusSchema = z.object({
  params: z.object({ id: uuidSchema }),
  body: z.object({
    isActive: z.boolean(),
  }),
});

export const updateEmailSchema = z.object({
  body: z.object({
    email: z.string().trim().email().toLowerCase(),
  }),
});

export const updateMyProfileSchema = z.object({
  body: z
    .object({
      fullName: z.string().trim().min(3).max(100).optional(),
      email: z.string().trim().email().toLowerCase().optional(),
    })
    .refine((data) => Boolean(data.fullName || data.email), {
      message: 'Provide fullName or email to update',
    }),
});
