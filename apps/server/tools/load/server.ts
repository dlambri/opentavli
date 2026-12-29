// The server under test, in a process of its own. Only the limits per address are lifted, because
// all simulated players come from this computer.
import { Redis } from 'ioredis';
import type { AddressInfo } from 'node:net';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import pg from 'pg';
import { buildApp } from '../../src/app.ts';
import { loadConfig } from '../../src/config.ts';
import { Metrics } from '../../src/metrics.ts';
import { ORIGIN, type ServerReport } from './report.ts';

const config = loadConfig(process.env);
const samples: Record<string, number[]> = {};
let measuring = false;

// The metrics only have coarse steps. Here every single time is kept.
// eslint-disable-next-line @typescript-eslint/unbound-method -- called with its object below
const measured = Metrics.prototype.message;
Metrics.prototype.message = function (this: Metrics, type, startedAt) {
  if (measuring) (samples[type] ??= []).push(performance.now() - startedAt);
  measured.call(this, type, startedAt);
};

const LIFTED = 1_000_000_000;
const pool = new pg.Pool({ connectionString: config.DATABASE_URL });
const redis = new Redis(config.REDIS_URL);
const app = await buildApp({
  logLevel: 'warn',
  pool,
  redis,
  cookieSecret: config.COOKIE_SECRET,
  origins: [ORIGIN],
  mailer: { send: () => Promise.resolve() },
  requestsPerMinute: LIFTED,
  joinsPerMinute: LIFTED,
  socketsPerMinute: LIFTED,
  socketsPerAddress: LIFTED,
});
await app.listen({ host: '127.0.0.1', port: 0 });

const delay = monitorEventLoopDelay({ resolution: 10 });
let cpu = process.cpuUsage();
let startedAt = 0;

process.on('message', (command) => {
  if (command === 'measure') {
    measuring = true;
    startedAt = performance.now();
    cpu = process.cpuUsage();
    delay.enable();
  } else if (command === 'report') {
    measuring = false;
    const { user, system } = process.cpuUsage(cpu);
    const report: ServerReport = {
      samples,
      cpuShare: (user + system) / 1000 / (performance.now() - startedAt),
      memoryMb: process.memoryUsage().rss / 2 ** 20,
      loopP99Ms: delay.percentile(99) / 1e6,
      loopMaxMs: delay.max / 1e6,
    };
    process.send?.({ report });
  } else if (command === 'stop') {
    void app.close().then(async () => {
      redis.disconnect();
      await pool.end();
      process.disconnect();
    });
  }
});

process.send?.({ url: `http://127.0.0.1:${(app.server.address() as AddressInfo).port}` });
