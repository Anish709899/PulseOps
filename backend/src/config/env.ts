import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().default(4000),
  APP_URL: z.string().default('http://localhost:5173'),
  API_URL: z.string().default('http://localhost:4000'),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  JWT_SECRET: z.string().min(16),
  JWT_EXPIRES_IN: z.string().default('7d'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().default('PulseOps <noreply@pulseops.local>'),
  CHECK_TIMEOUT_MS: z.coerce.number().default(10000),
  DEFAULT_CHECK_INTERVAL_SEC: z.coerce.number().default(60),
  MAX_REDIRECTS: z.coerce.number().default(3),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  if (process.env.NODE_ENV !== 'test') {
    process.exit(1);
  }
}

export const env = (parsed.success
  ? parsed.data
  : {
      NODE_ENV: 'test' as const,
      API_PORT: 4000,
      APP_URL: 'http://localhost:5173',
      API_URL: 'http://localhost:4000',
      DATABASE_URL: process.env.DATABASE_URL || 'postgresql://pulseops:pulseops@localhost:5432/pulseops_test',
      REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',
      JWT_SECRET: process.env.JWT_SECRET || 'test-secret-key-min-16',
      JWT_EXPIRES_IN: '1d',
      SMTP_HOST: undefined,
      SMTP_PORT: 587,
      SMTP_SECURE: false,
      SMTP_USER: undefined,
      SMTP_PASS: undefined,
      EMAIL_FROM: 'PulseOps <noreply@pulseops.local>',
      CHECK_TIMEOUT_MS: 5000,
      DEFAULT_CHECK_INTERVAL_SEC: 60,
      MAX_REDIRECTS: 3,
    }) as z.infer<typeof envSchema>;
