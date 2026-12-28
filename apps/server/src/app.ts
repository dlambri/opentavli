import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import websocket from '@fastify/websocket';
import {
  clockFor,
  HEARTBEAT_MS,
  type ClockPreset,
  type ClockSettings,
  type DependencyStatus,
  type Readiness,
} from '@opentavli/protocol';
import type { MatchFormat } from '@opentavli/rules';
import Fastify, { type FastifyInstance } from 'fastify';
import type { Redis } from 'ioredis';
import type { Writable } from 'node:stream';
import type pg from 'pg';
import { z } from 'zod';
import { migrateDatabase, openDatabase } from './db/database.ts';
import { AppError, safeError } from './errors.ts';
import { registerMatchRoutes } from './match-routes.ts';
import { MatchService } from './matches/match-service.ts';
import { MatchStore } from './matches/match-store.ts';
import { GuestSessions } from './sessions.ts';

export interface AppOptions {
  logLevel: string;
  logStream?: Writable;
  pool: pg.Pool;
  redis: Redis;
  cookieSecret: string;
  /** Web origins that may use the API, such as https://example.org. */
  origins: string[];
  probeTimeoutMs?: number;
  seedTimeoutMs?: number;
  joinsPerMinute?: number;
  messagesPerSecond?: number;
  clockFor?: (preset: ClockPreset, format: MatchFormat) => ClockSettings;
}

/** How often the server notes that it is running. A crash costs players at most this much time. */
const ALIVE_MS = 2000;
const RETRY_MS = 2000;

async function check(probe: () => Promise<unknown>, timeoutMs: number): Promise<DependencyStatus> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('Probe timed out'));
    }, timeoutMs);
  });
  try {
    await Promise.race([probe(), timeout]);
    return 'up';
  } catch {
    return 'down';
  } finally {
    clearTimeout(timer);
  }
}

/** Builds the server. Matches work once `prepare` has reached the database. */
export async function buildApp(options: AppOptions): Promise<FastifyInstance> {
  const { pool, redis, origins, probeTimeoutMs = 2000 } = options;
  const app = Fastify({
    logger: {
      level: options.logLevel,
      serializers: {
        err: safeError as (error: Error) => { type: string; message: string; stack: string },
      },
      ...(options.logStream && { stream: options.logStream }),
    },
    bodyLimit: 16 * 1024,
  });

  const db = openDatabase(pool);
  const onError = (error: unknown) => {
    app.log.error({ err: error }, 'Match error');
  };
  const service = new MatchService({
    store: new MatchStore(db),
    clockFor: options.clockFor ?? clockFor,
    seedTimeoutMs: options.seedTimeoutMs ?? 30_000,
    onError,
  });

  let prepared = false;
  let closing = false;
  const timers: NodeJS.Timeout[] = [];
  const prepare = async (): Promise<void> => {
    try {
      await migrateDatabase(db);
      await service.resumeAll();
    } catch (error) {
      if (closing) return;
      app.log.error({ err: error }, 'The database is not ready yet');
      timers.push(setTimeout(() => void prepare(), RETRY_MS));
      return;
    }
    if (closing) return;
    prepared = true;
    timers.push(
      setInterval(() => {
        service.heartbeat().catch(onError);
      }, ALIVE_MS),
      setInterval(() => void service.sweep(), HEARTBEAT_MS / 2),
    );
  };
  let preparing: Promise<void> | undefined;
  app.addHook('onReady', () => {
    preparing = prepare();
  });
  app.addHook('preClose', async () => {
    closing = true;
    timers.forEach(clearTimeout);
    // A database that hangs must not keep the server from stopping.
    await check(() => preparing ?? Promise.resolve(), probeTimeoutMs);
    timers.forEach(clearTimeout);
    await service.close();
    if (prepared) await service.heartbeat().catch(onError);
  });

  await app.register(helmet);
  await app.register(cookie, { secret: options.cookieSecret });
  await app.register(rateLimit, {
    global: false,
    redis,
    // Players should not be locked out because Redis is down.
    skipOnError: true,
    errorResponseBuilder: () => new AppError('tooMany'),
  });
  await app.register(websocket, { options: { maxPayload: 4096 } });

  app.setErrorHandler((error: Error & { statusCode?: number }, request, reply) => {
    if (error instanceof AppError) return reply.code(error.statusCode).send({ error: error.code });
    if (error instanceof z.ZodError || (error.statusCode ?? 500) < 500) {
      return reply.code(400).send({ error: 'invalid' });
    }
    request.log.error({ err: error }, 'Request failed');
    return reply.code(503).send({ error: 'unavailable' });
  });
  app.setNotFoundHandler((_request, reply) => reply.code(404).send({ error: 'notFound' }));

  app.addHook('onRequest', (request, _reply, done) => {
    // Browsers always name the origin of these requests, so other sites cannot forge them.
    const crossSiteRisk = request.method !== 'GET' || request.headers.upgrade !== undefined;
    if (crossSiteRisk && !origins.includes(request.headers.origin ?? '')) {
      done(new AppError('notAllowed'));
    } else if (!prepared && request.url.startsWith('/api/matches')) {
      done(new AppError('unavailable'));
    } else done();
  });

  app.get('/api/health/live', () => ({ status: 'live' }));

  app.get('/api/health/ready', async (_request, reply): Promise<Readiness> => {
    const [database, cache] = await Promise.all([
      check(() => pool.query('SELECT 1'), probeTimeoutMs),
      check(() => redis.ping(), probeTimeoutMs),
    ]);
    const ready = prepared && database === 'up' && cache === 'up';
    void reply.code(ready ? 200 : 503).header('cache-control', 'no-store');
    return { status: ready ? 'ready' : 'unavailable', checks: { database, redis: cache } };
  });

  registerMatchRoutes(app, {
    service,
    sessions: new GuestSessions(db),
    joinsPerMinute: options.joinsPerMinute ?? 30,
    messagesPerSecond: options.messagesPerSecond ?? 5,
  });

  return app;
}
