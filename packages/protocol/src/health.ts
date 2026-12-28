import { z } from 'zod';

export const dependencyStatusSchema = z.enum(['up', 'down']);

export const readinessSchema = z.object({
  status: z.enum(['ready', 'unavailable']),
  checks: z.object({ database: dependencyStatusSchema, redis: dependencyStatusSchema }),
});

export type DependencyStatus = z.infer<typeof dependencyStatusSchema>;
export type Readiness = z.infer<typeof readinessSchema>;
