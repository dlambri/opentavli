import { z } from 'zod';

const configSchema = z.object({
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(0).max(65535).default(3001),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z.url().default('postgres://tavli:tavli@127.0.0.1:5432/tavli'),
  REDIS_URL: z.url().default('redis://127.0.0.1:6379'),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: Record<string, string | undefined>): Config {
  if (env['NODE_ENV'] === 'production' && !(env['DATABASE_URL'] && env['REDIS_URL'])) {
    throw new Error('DATABASE_URL and REDIS_URL are required in production');
  }
  return configSchema.parse(env);
}
