import { z } from 'zod';
import { indianPhoneSchema, passwordStrengthSchema } from '../../validators/common.validator.js';

export const mentorRegisterSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(3).max(100),
    employeeId: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .regex(/^[A-Za-z0-9_-]+$/, 'Employee ID must use letters, numbers, hyphens, or underscores'),
    email: z.string().trim().email().toLowerCase(),
    phone: indianPhoneSchema,
    qualification: z.string().trim().min(2).max(150),
    college: z.string().trim().max(150).optional(),
    yearsOfExperience: z.coerce.number().min(0).max(60),
    linkedinUrl: z
      .string()
      .trim()
      .url()
      .regex(/linkedin\.com\/in\//i, 'Must be a valid LinkedIn profile URL')
      .optional()
      .or(z.literal('')),
    skills: z
      .union([z.array(z.string().trim().min(1)), z.string().trim().min(1)])
      .transform((val) =>
        Array.isArray(val)
          ? val
          : val.split(',').map((s) => s.trim()).filter(Boolean)
      )
      .refine((arr) => arr.length >= 1, 'At least one technical skill is required'),
    bio: z.string().trim().max(500).optional(),
    password: passwordStrengthSchema,
    confirmPassword: z.string(),
  }).refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(1, 'Password is required'),
  }),
});

export const refreshTokenSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
  }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().trim().email().toLowerCase(),
  }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(1, 'Reset token is required'),
    password: passwordStrengthSchema,
    confirmPassword: z.string(),
  }).refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  }),
});

export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordStrengthSchema,
    confirmPassword: z.string(),
  }).refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  }),
});
