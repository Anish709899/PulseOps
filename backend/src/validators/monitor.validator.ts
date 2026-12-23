import { z } from 'zod';

const allowedIntervals = [30, 60, 120, 300, 600, 900, 1800, 3600] as const;

export const createMonitorSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120),
    url: z.string().trim().url().max(2048),
    method: z.enum(['GET', 'HEAD']).default('GET'),
    intervalSec: z.number().int().refine((v) => (allowedIntervals as readonly number[]).includes(v), {
      message: `intervalSec must be one of: ${allowedIntervals.join(', ')}`,
    }).default(60),
    timeoutMs: z.number().int().min(1000).max(30000).default(10000),
    expectedStatusCode: z.number().int().min(100).max(599).default(200),
  }),
});

export const updateMonitorSchema = z.object({
  params: z.object({
    id: z.string().min(1),
  }),
  body: z.object({
    name: z.string().trim().min(2).max(120).optional(),
    url: z.string().trim().url().max(2048).optional(),
    method: z.enum(['GET', 'HEAD']).optional(),
    intervalSec: z
      .number()
      .int()
      .refine((v) => (allowedIntervals as readonly number[]).includes(v), {
        message: `intervalSec must be one of: ${allowedIntervals.join(', ')}`,
      })
      .optional(),
    timeoutMs: z.number().int().min(1000).max(30000).optional(),
    expectedStatusCode: z.number().int().min(100).max(599).optional(),
  }),
});

export const monitorIdSchema = z.object({
  params: z.object({
    id: z.string().min(1),
  }),
});
