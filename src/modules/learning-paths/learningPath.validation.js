import { z } from 'zod';
import { paginationQuerySchema, uuidSchema } from '../../validators/common.validator.js';

const topicSchema = z.object({
  title: z.string().trim().min(1).max(200),
  subtopics: z.string().trim().max(1000).optional(),
  resourceLabel: z.string().trim().max(200).optional(),
  resourceUrl: z.string().trim().url().optional().or(z.literal('')),
  estimatedHrs: z.string().trim().max(40).optional(),
});

const phaseSchema = z.object({
  title: z.string().trim().min(1).max(180),
  estimatedDuration: z.string().trim().max(60).optional(),
  topics: z.array(topicSchema).default([]),
});

export const createTemplateSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(180),
    domain: z.string().trim().min(2).max(120),
    difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).default('INTERMEDIATE'),
    estimatedDuration: z.string().trim().min(1).max(60),
    description: z.string().trim().max(2000).optional(),
    learningObjectives: z.string().trim().max(2000).optional(),
    status: z.enum(['DRAFT', 'ACTIVE', 'INACTIVE']).default('ACTIVE'),
    phases: z.array(phaseSchema).min(1),
  }),
});

export const updateTemplateSchema = z.object({
  params: z.object({ id: uuidSchema }),
  body: z.object({
    name: z.string().trim().min(2).max(180).optional(),
    domain: z.string().trim().min(2).max(120).optional(),
    difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
    estimatedDuration: z.string().trim().min(1).max(60).optional(),
    description: z.string().trim().max(2000).optional(),
    learningObjectives: z.string().trim().max(2000).optional(),
    status: z.enum(['DRAFT', 'ACTIVE', 'INACTIVE']).optional(),
    phases: z.array(phaseSchema).optional(),
  }),
});

export const listTemplatesSchema = z.object({
  query: paginationQuerySchema.extend({
    domain: z.string().trim().optional(),
    difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
    status: z.enum(['DRAFT', 'ACTIVE', 'INACTIVE']).optional(),
  }),
});

export const assignLearningPathSchema = z.object({
  params: z.object({ id: uuidSchema }),
  body: z.object({
    assignments: z
      .array(
        z.object({
          associationId: uuidSchema,
          startDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
          includedPhaseIds: z.array(uuidSchema).optional(),
        })
      )
      .min(1),
  }),
});

export const updateTopicProgressSchema = z.object({
  params: z.object({ topicId: uuidSchema }),
  body: z.object({
    status: z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED']),
  }),
});

export const associationIdParamSchema = z.object({
  params: z.object({ associationId: uuidSchema }),
});
