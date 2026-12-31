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
  type Operator,
  type Readiness,
} from '@opentavli/protocol';
import type { MatchFormat } from '@opentavli/rules';
import Fastify, { type FastifyInstance } from 'fastify';
import type { Redis } from 'ioredis';
import type { Writable } from 'node:stream';
import type pg from 'pg';
import { z } from 'zod';
import { migrateDatabase, openDatabase } from './db/database.ts';
import { registerAdminRoutes } from './admin/admin-routes.ts';
import { Admin } from './admin/admin.ts';
import { Settings } from './admin/settings.ts';
import { registerAccountRoutes } from './accounts/account-routes.ts';
import { Accounts } from './accounts/accounts.ts';
import type { Mailer } from './accounts/mail.ts';
import { Profiles } from './accounts/profiles.ts';
import { registerCommunityRoutes } from './community/community-routes.ts';
import { findPlayer, Social } from './community/social.ts';
import { AppError, safeError } from './errors.ts';
import { registerMatchRoutes } from './match-routes.ts';
import { Metrics } from './metrics.ts';
import { Lobby, LobbyStore } from './matches/lobby.ts';
import { MatchService } from './matches/match-service.ts';
import { MatchStore } from './matches/match-store.ts';
import { Moderation } from './moderation/moderation.ts';
import { Signals } from './moderation/signals.ts';
import { DeviceGames } from './games/device-games.ts';
import { GameList } from './games/game-list.ts';
import { registerGameRoutes } from './games/game-routes.ts';
import { Notifications } from './notifications/notifications.ts';
import type { Pusher } from './notifications/push.ts';
import { Sessions } from './sessions.ts';
import { Tournaments } from './tournaments/tournaments.ts';

export interface AppOptions {
  logLevel: string;
  logStream?: Writable;
  pool: pg.Pool;
  redis: Redis;
  cookieSecret: string;
  /** Web origins that may use the API, such as https://example.org. Emails link to the first. */
  origins: [string, ...string[]];
  mailer: Mailer;
  /** Without it, there are no notifications. */
  pusher?: Pusher;
  /** Who runs the site, until an administrator enters someone else. */
  operator?: Operator;
  /** Stops the server. Only where something starts it again. */
  restart?: () => void;
  /** Reverse proxies that may name the address of a visitor. */
  trustedProxies?: string[];
  /** Opens /api/metrics to whoever sends it. */
  metricsToken?: string;
  mailsPerHour?: number;
  attemptsPerMinute?: number;
  probeTimeoutMs?: number;
  seedTimeoutMs?: number;
  /** All requests per minute and address that have no limit of their own. */
  requestsPerMinute?: number;
  joinsPerMinute?: number;
  socketsPerMinute?: number;
  /** WebSockets that one address can have open. */
  socketsPerAddress?: number;
  messagesPerSecond?: number;
  changesPerMinute?: number;
  reportsPerHour?: number;
  /** Reports of games against the computer, per minute and address. */
  gameReportsPerMinute?: number;
  /** How often free players of tournaments get opponents. */
  pairingMs?: number;
  clockFor?: (preset: ClockPreset, format: MatchFormat) => ClockSettings;
}

/** What the server can answer before it has reached the database. */
const WITHOUT_DATABASE = /^\/api\/health\//;

/** How often the server notes that it is running. A crash costs players at most this much time. */
const ALIVE_MS = 2000;
const RETRY_MS = 2000;
/** How often to look for rated matches that were not compared with the engine yet. */
const SIGNALS_MS = 10_000;
const CLEAN_UP_MS = 60 * 60 * 1000;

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
    // Nobody needs longer to send the few bytes of a request.
    requestTimeout: 30_000,
    ...(options.trustedProxies?.length && { trustProxy: options.trustedProxies }),
  });

  const db = openDatabase(pool);
  const metrics = new Metrics(pool);
  const onError = (error: unknown) => {
    metrics.error('match');
    app.log.error({ err: error }, 'Match error');
  };
  const notifications = new Notifications(db, options.pusher ?? null, (error) => {
    metrics.error('push');
    app.log.error({ err: error }, 'Could not send a notification');
  });
  const lobbyStore = new LobbyStore(redis);
  const settings = new Settings(db, options.operator);
  const service = new MatchService({
    store: new MatchStore(db),
    chatText: () => settings.current.chatText,
    lobby: lobbyStore,
    clockFor: options.clockFor ?? clockFor,
    seedTimeoutMs: options.seedTimeoutMs ?? 30_000,
    onError,
    onWanted: (matchId, { playerId, why, by }) => {
      notifications.notify(playerId, why, by, matchId);
      if (why === 'invite' && by !== null) void mailInvitation(matchId, playerId, by);
    },
  });
  const accounts = new Accounts({
    db,
    mailer: options.mailer,
    webUrl: origins[0],
    onMailError: (error) => {
      // The message of a mail server can contain the address, so only the code is kept.
      const code = error instanceof Error && 'code' in error ? error.code : undefined;
      metrics.error('mail');
      app.log.error({ code }, 'Could not send an email');
    },
  });

  /** The host does not wait for it, and gets the match even if it fails. */
  const mailInvitation = async (matchId: string, playerId: string, by: string): Promise<void> => {
    try {
      await accounts.mailInvitation(playerId, by, (await service.get(matchId)).info(null));
    } catch (error) {
      onError(error);
    }
  };

  const tournaments = new Tournaments({ db, service, onError });
  const signals = new Signals(db, onError);
  const moderation = new Moderation({
    db,
    onSuspend: async (userId) => {
      await tournaments.leaveAll(userId);
      await service.forfeitAll(userId);
    },
  });

  let prepared = false;
  let closing = false;
  const timers: NodeJS.Timeout[] = [];
  const prepare = async (): Promise<void> => {
    try {
      await migrateDatabase(db);
      await settings.load();
      await service.resumeAll();
      // What a crash left behind. Without Redis there is nothing to clear, and matches still work.
      await lobbyStore.clear().catch(onError);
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
      setInterval(() => {
        if (settings.current.onlinePlay) void tournaments.pair();
      }, options.pairingMs ?? 2000),
      setInterval(() => void signals.run(), SIGNALS_MS),
      setInterval(() => {
        service.cleanUp().catch(onError);
        accounts.cleanUp().catch(onError);
      }, CLEAN_UP_MS),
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
    await check(() => tournaments.close(), probeTimeoutMs);
    await check(() => signals.close(), probeTimeoutMs);
    await service.close();
    await check(() => accounts.close(), probeTimeoutMs);
    await check(() => notifications.close(), probeTimeoutMs);
    if (prepared) await service.heartbeat().catch(onError);
  });

  await app.register(helmet);
  await app.register(cookie, { secret: options.cookieSecret });
  await app.register(rateLimit, {
    max: options.requestsPerMinute ?? 600,
    timeWindow: 60_000,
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
    metrics.error('request');
    request.log.error({ err: error }, 'Request failed');
    return reply.code(503).send({ error: 'unavailable' });
  });
  app.setNotFoundHandler((_request, reply) => reply.code(404).send({ error: 'notFound' }));

  app.addHook('onRequest', (request, _reply, done) => {
    // Browsers always name the origin of these requests, so other sites cannot forge them.
    // HEAD is a GET without the body. Monitors use it.
    const reads = request.method === 'GET' || request.method === 'HEAD';
    const crossSiteRisk = !reads || request.headers.upgrade !== undefined;
    if (crossSiteRisk && !origins.includes(request.headers.origin ?? '')) {
      done(new AppError('notAllowed'));
    } else if (!prepared && !WITHOUT_DATABASE.test(request.url)) {
      done(new AppError('unavailable'));
    } else done();
  });

  metrics.register(app, options.metricsToken);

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

  const sessions = new Sessions(db, () => settings.current.guestPlay);
  const connections = registerMatchRoutes(app, {
    service,
    lobby: new Lobby(lobbyStore, service),
    sessions,
    metrics,
    findPlayerId: async (name) => {
      const { id, disabledAt } = await findPlayer(db, name);
      if (disabledAt) throw new AppError('noPlayer');
      return id;
    },
    mayBegin: () => settings.current.onlinePlay,
    joinsPerMinute: options.joinsPerMinute ?? 30,
    messagesPerSecond: options.messagesPerSecond ?? 5,
    socketsPerMinute: options.socketsPerMinute ?? 60,
    socketsPerAddress: options.socketsPerAddress ?? 100,
  });
  const load = () => ({ matches: service.size, connections: connections() });
  metrics.watchMatches(load);
  registerAccountRoutes(app, {
    accounts,
    profiles: new Profiles(db),
    sessions,
    service,
    settings,
    attemptsPerMinute: options.attemptsPerMinute ?? 20,
    mailsPerHour: options.mailsPerHour ?? 30,
  });

  registerCommunityRoutes(app, {
    social: new Social(db),
    notifications,
    tournaments,
    moderation,
    sessions,
    settings,
    changesPerMinute: options.changesPerMinute ?? 60,
    reportsPerHour: options.reportsPerHour ?? 20,
  });

  const store = new MatchStore(db);
  registerGameRoutes(app, {
    games: new DeviceGames(db),
    list: new GameList(db, store, (id) => service.scores(id)),
    sessions,
    reportsPerMinute: options.gameReportsPerMinute ?? 120,
  });

  registerAdminRoutes(app, {
    admin: new Admin({
      db,
      accounts,
      settings,
      onLeave: async (userId) => {
        await tournaments.leaveAll(userId);
        const invited = await service.invitationsFor(userId);
        await service.withdraw([...(await accounts.openInvitations(userId)), ...invited]);
        await service.forfeitAll(userId);
      },
    }),
    accounts,
    settings,
    sessions,
    load,
    restart: options.restart,
    attemptsPerMinute: options.attemptsPerMinute ?? 20,
    changesPerMinute: options.changesPerMinute ?? 60,
  });

  return app;
}
