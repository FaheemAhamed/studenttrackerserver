import { z } from 'zod';
import { indianPhoneSchema, paginationQuerySchema } from '../../validators/common.validator.js';

export const listMentorsSchema = z.object({
  query: paginationQuerySchema.extend({
    approvalStatus: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
    isActive: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  }),
});

const skillsPreprocess = z.preprocess((val) => {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return trimmed
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return val;
}, z.array(z.string().trim().min(1)).optional());

export const updateMentorProfileSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(3).max(100).optional(),
    phone: z.preprocess(
      (v) => (v === '' || v === undefined ? undefined : v),
      indianPhoneSchema.optional()
    ),
    qualification: z.preprocess(
      (v) => (v === '' || v === undefined ? undefined : v),
      z.string().trim().min(2).max(150).optional()
    ),
    college: z.string().trim().max(150).optional(),
    yearsOfExperience: z.preprocess(
      (v) => (v === '' || v === undefined ? undefined : v),
      z.coerce.number().min(0).max(60).optional()
    ),
    linkedinUrl: z.string().trim().url().optional().or(z.literal('')),
    skills: skillsPreprocess,
    bio: z.string().trim().max(500).optional(),
  }),
});

export const mentorDashboardQuerySchema = z.object({
  query: z.object({
    range: z.enum(['7d', '30d', '90d', 'custom']).default('30d'),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  }),
});
