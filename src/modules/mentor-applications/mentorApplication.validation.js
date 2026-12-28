import { z } from 'zod';
import {
  indianPhoneSchema,
  paginationQuerySchema,
  uuidSchema,
} from '../../validators/common.validator.js';

export const listApplicationsSchema = z.object({
  query: paginationQuerySchema.extend({
    status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
  }),
});

export const approveApplicationSchema = z.object({
  params: z.object({ id: uuidSchema }),
  body: z.object({
    batchName: z.string().trim().min(2).max(120).optional(),
  }),
});

export const rejectApplicationSchema = z.object({
  params: z.object({ id: uuidSchema }),
  body: z.object({
    reason: z.string().trim().min(5, 'Rejection reason is required').max(1000),
  }),
});

export const reapplySchema = z.object({
  body: z.object({
    email: z.string().trim().email().toLowerCase(),
    fullName: z.string().trim().min(3).max(100).optional(),
    phone: indianPhoneSchema.optional(),
    qualification: z.string().trim().min(2).max(150).optional(),
    college: z.string().trim().max(150).optional(),
    yearsOfExperience: z.coerce.number().min(0).max(60).optional(),
    linkedinUrl: z.string().trim().url().optional().or(z.literal('')),
    skills: z.array(z.string().trim().min(1)).optional(),
    bio: z.string().trim().max(500).optional(),
  }),
});
