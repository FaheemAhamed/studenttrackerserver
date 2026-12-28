import { z } from 'zod';
import {
  indianPhoneSchema,
  paginationQuerySchema,
  passwordStrengthSchema,
  uuidSchema,
} from '../../validators/common.validator.js';

const studentInputSchema = z.object({
  fullName: z.string().trim().min(3).max(100),
  email: z.string().trim().email().toLowerCase(),
  phone: indianPhoneSchema,
  college: z.string().trim().max(150).optional(),
  degree: z.string().trim().max(100).optional(),
  branch: z.string().trim().max(120).optional(),
  graduationYear: z.coerce.number().int().min(1980).max(2040).optional(),
  skills: z.array(z.string().trim().min(1)).optional().default([]),
  temporaryPassword: passwordStrengthSchema.optional(),
});

export const createStudentSchema = z.object({
  body: studentInputSchema,
});

export const bulkCreateStudentsSchema = z.object({
  body: z.object({
    students: z.array(studentInputSchema).min(1).max(200),
  }),
});

export const listStudentsSchema = z.object({
  query: paginationQuerySchema.extend({
    college: z.string().trim().optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  }),
});

export const updatePermittedProfileSchema = z.object({
  body: z.object({
    phone: indianPhoneSchema.optional(),
    skills: z.array(z.string().trim().min(1)).optional(),
    bio: z.string().trim().max(500).optional(),
  }),
});

export const mentorUpdateStudentSchema = z.object({
  params: z.object({ id: uuidSchema }),
  body: z.object({
    fullName: z.string().trim().min(3).max(100).optional(),
    phone: indianPhoneSchema.optional(),
    college: z.string().trim().max(150).optional(),
    degree: z.string().trim().max(100).optional(),
    branch: z.string().trim().max(120).optional(),
    graduationYear: z.coerce.number().int().min(1980).max(2040).optional(),
    skills: z.array(z.string().trim().min(1)).optional(),
  }),
});
