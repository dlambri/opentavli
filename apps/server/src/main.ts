import { SOURCE_URL } from '@opentavli/protocol';
import { Redis } from 'ioredis';
import pg from 'pg';
import { smtpMailer } from './accounts/mail.ts';
import { buildApp } from './app.ts';
import { loadConfig } from './config.ts';
import { webPusher } from './notifications/push.ts';

const config = loadConfig(process.env);
/** Push services want an HTTPS address for complaints, which a development server does not have. */
const [site] = config.ORIGINS;
const contact = site.startsWith('https:') ? site : SOURCE_URL;
const pool = new pg.Pool({ connectionString: config.DATABASE_URL, connectionTimeoutMillis: 2000 });
const redis = new Redis(config.REDIS_URL, { maxRetriesPerRequest: 1 });

let stopping = false;
async function stop(): Promise<void> {
  if (stopping) return;
  stopping = true;
  await app.close();
  redis.disconnect();
  await pool.end();
}

/** Longer than closing everything should take. */
const STOP_MS = 20_000;
/** Nobody else is there to end a server that does not manage to stop. */
function restart(): void {
  setTimeout(() => process.exit(1), STOP_MS).unref();
  void stop().finally(() => process.exit());
}

const app = await buildApp({
  logLevel: config.LOG_LEVEL,
  pool,
  redis,
  cookieSecret: config.COOKIE_SECRET,
  origins: config.ORIGINS,
  mailer: smtpMailer(config.SMTP_URL, config.MAIL_FROM),
  mailsPerHour: config.MAILS_PER_HOUR,
  trustedProxies: config.TRUSTED_PROXIES,
  ...(config.PUSH_KEY !== undefined && {
    pusher: webPusher(config.PUSH_KEY, contact),
  }),
  ...(config.OPERATOR_NAME &&
    config.OPERATOR_ADDRESS &&
    config.OPERATOR_EMAIL && {
      operator: {
        name: config.OPERATOR_NAME,
        address: config.OPERATOR_ADDRESS,
        email: config.OPERATOR_EMAIL,
      },
    }),
  // In production, Docker or Podman starts a server that has stopped again.
  ...(process.env['NODE_ENV'] === 'production' && { restart }),
  ...(config.METRICS_TOKEN !== undefined && { metricsToken: config.METRICS_TOKEN }),
});

// Both clients reconnect by themselves. Without a listener, an idle error would end the process.
pool.on('error', (error) => {
  app.log.error({ err: error }, 'PostgreSQL connection error');
});
let redisErrorLogged = false;
redis.on('error', (error: Error) => {
  if (!redisErrorLogged) app.log.error({ err: error }, 'Redis connection error');
  redisErrorLogged = true;
});
redis.on('ready', () => {
  redisErrorLogged = false;
});

process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());

await app.listen({ host: config.HOST, port: config.PORT });
