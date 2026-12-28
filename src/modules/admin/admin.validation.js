import { z } from 'zod';

export const dashboardQuerySchema = z.object({
  query: z.object({
    range: z.enum(['7d', '30d', '90d', 'year', 'custom']).default('30d'),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  }),
});
