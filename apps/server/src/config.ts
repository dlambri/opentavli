import { APP_NAME } from '@opentavli/protocol';
import { isIP } from 'node:net';
import { z } from 'zod';

/** Signs the cookies of a development server. Everyone can read it here. */
const DEVELOPMENT_SECRET = 'for-development-only-not-a-secret';

const PROXY_NAMES = ['loopback', 'linklocal', 'uniquelocal'];
const isProxy = (text: string): boolean => {
  const [address = '', bits, ...rest] = text.split('/');
  if (bits !== undefined && (!/^\d{1,3}$/.test(bits) || rest.length > 0)) return false;
  return PROXY_NAMES.includes(text) || isIP(address) !== 0;
};

const configSchema = z.object({
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(0).max(65535).default(3001),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z.url().default('postgres://tavli:tavli@127.0.0.1:5433/tavli'),
  REDIS_URL: z.url().default('redis://127.0.0.1:6380'),
  COOKIE_SECRET: z.string().min(32).default(DEVELOPMENT_SECRET),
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
  /**
   * The reverse proxies whose word about the address of a visitor is taken, separated by commas:
   * addresses, networks such as 10.0.0.0/8, or loopback, linklocal and uniquelocal.
   */
  TRUSTED_PROXIES: z
    .string()
    .default('')
    .transform((list) =>
      list
        .split(',')
        .map((proxy) => proxy.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.string().refine(isProxy, 'Not an address or network'))),
  /**
   * Turns on notifications of the browser: a secret key of 32 bytes in base64url. With another key,
   * everyone has to turn them on again.
   */
  PUSH_KEY: z
    .string()
    .regex(/^([0-9A-Za-z_-]{43})?$/)
    .transform((key) => key || undefined)
    .optional(),
  /** Who runs the site, for the privacy notice. It shows them only if all three are set. */
  OPERATOR_NAME: z.string().trim().default(''),
  OPERATOR_ADDRESS: z.string().trim().default(''),
  OPERATOR_EMAIL: z.union([z.literal(''), z.email()]).default(''),
  /** Whoever sends this as a bearer token may read /api/metrics. Without it the page is off. */
  METRICS_TOKEN: z.string().min(16).optional(),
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
  const config = configSchema.parse(env);
  if (env['NODE_ENV'] === 'production' && config.COOKIE_SECRET === DEVELOPMENT_SECRET) {
    throw new Error('COOKIE_SECRET must not be the one for development');
  }
  return config;
}
