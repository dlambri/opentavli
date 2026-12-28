import { APP_NAME } from '@opentavli/protocol';
import { z } from 'zod';

const configSchema = z.object({
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(0).max(65535).default(3001),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z.url().default('postgres://tavli:tavli@127.0.0.1:5433/tavli'),
  REDIS_URL: z.url().default('redis://127.0.0.1:6380'),
  COOKIE_SECRET: z.string().min(32).default('for-development-only-not-a-secret'),
  /** Web origins that may use the API, separated by commas. Links in emails use the first one. */
  ORIGINS: z
    .string()
    .default('http://localhost:5173')
    .transform((list) => list.split(',').map((origin) => origin.trim()))
    .pipe(z.tuple([z.url()], z.url())),
  SMTP_URL: z.url({ protocol: /^smtps?$/ }).default('smtp://127.0.0.1:1026'),
  /** The sender of the emails, as an address or as Name <address>. */
  MAIL_FROM: z.string().min(3).default(`${APP_NAME} <no-reply@localhost>`),
  /** How many emails one address on the internet can make the server send. */
  MAILS_PER_HOUR: z.coerce.number().int().min(1).default(30),
});

const REQUIRED_IN_PRODUCTION = [
  'DATABASE_URL',
  'REDIS_URL',
  'COOKIE_SECRET',
  'ORIGINS',
  'SMTP_URL',
  'MAIL_FROM',
] as const;

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: Record<string, string | undefined>): Config {
  const missing = REQUIRED_IN_PRODUCTION.filter((name) => !env[name]);
  if (env['NODE_ENV'] === 'production' && missing.length > 0) {
    throw new Error(`${missing.join(', ')} required in production`);
  }
  return configSchema.parse(env);
}
