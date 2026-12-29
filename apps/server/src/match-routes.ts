import type { WebSocket } from '@fastify/websocket';
import {
  clientMessageSchema,
  createMatchSchema,
  matchIdSchema,
  pairingSchema,
  type LiveMatchInfo,
  type MatchInfo,
  type MatchRecord,
  type OpenMatch,
  type OwnMatches,
  type Transcript,
} from '@opentavli/protocol';
import type { Player } from '@opentavli/rules';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { AppError } from './errors.ts';
import type { Connection, LiveMatch } from './matches/live-match.ts';
import type { Lobby } from './matches/lobby.ts';
import type { Invitee, MatchService } from './matches/match-service.ts';
import type { Metrics } from './metrics.ts';
import { idsOf, type Sessions } from './sessions.ts';

interface Options {
  service: MatchService;
  lobby: Lobby;
  sessions: Sessions;
  metrics: Metrics;
  /** Fails if no account has this name. */
  findPlayerId: (name: string) => Promise<string>;
  /** Whether new matches may begin. */
  mayBegin: () => boolean;
  /** Requests per minute and address that create or join matches. */
  joinsPerMinute: number;
  /** Messages per second and connection, on average. */
  messagesPerSecond: number;
  /** WebSockets that one address can open per minute, and have open at once. */
  socketsPerMinute: number;
  socketsPerAddress: number;
}

type MatchRequest = FastifyRequest<{ Params: { id: string } }>;

/** A connection may send this many seconds' worth of messages at once. */
const BURST_SECONDS = 4;

const CLOSE_POLICY = 1008;
const CLOSE_RESTART = 1012;
/** A client that has not read this much is too slow, and gets a fresh start by reconnecting. */
const MAX_BUFFERED_BYTES = 1_000_000;

/** Returns a function that counts the open WebSockets. */
export function registerMatchRoutes(app: FastifyInstance, options: Options): () => number {
  const { service, lobby, sessions, findPlayerId, joinsPerMinute, socketsPerAddress } = options;
  /** For requests that begin a match. */
  const limited = {
    config: { rateLimit: { max: joinsPerMinute, timeWindow: 60_000 } },
    preHandler: (_request: unknown, _reply: unknown, done: (error?: Error) => void) => {
      done(options.mayBegin() ? undefined : new AppError('off'));
    },
  };
  const idOf = (request: MatchRequest): string => {
    const id = matchIdSchema.safeParse(request.params.id);
    if (!id.success) throw new AppError('notFound');
    return id.data;
  };

  app.post('/api/matches', limited, async (request, reply): Promise<{ id: string }> => {
    const body = createMatchSchema.parse(request.body);
    const [identity, viewer] = await sessions.identify(request, reply);
    if (body.lobby) await lobby.withdrawOwn(viewer);
    let invitee: Invitee | undefined;
    if (body.invite !== undefined) {
      if (!viewer.user) throw new AppError('signIn');
      invitee = { id: await findPlayerId(body.invite), hostName: viewer.user.name };
    }
    const id = await service.create(identity, body, invitee);
    void reply.code(201);
    return { id };
  });

  /** The invitations and unfinished matches of the person asking. */
  app.get('/api/own-matches', async (request, reply): Promise<OwnMatches> => {
    void reply.header('cache-control', 'no-store');
    return service.own(await sessions.find(request));
  });

  app.get('/api/lobby', async (request): Promise<{ matches: OpenMatch[] }> => ({
    matches: await lobby.list(await sessions.find(request)),
  }));

  /** Quick pairing: seats the person in a match that waits, or in a new one that others can join. */
  app.post('/api/lobby/pair', limited, async (request, reply): Promise<{ id: string }> => {
    const terms = pairingSchema.parse(request.body);
    const [identity, viewer] = await sessions.identify(request, reply);
    return { id: await lobby.pair(identity, viewer, terms) };
  });

  app.get('/api/live', async (): Promise<{ matches: LiveMatchInfo[] }> => ({
    matches: await service.watchable(),
  }));

  app.get('/api/matches/:id', async (request: MatchRequest, reply): Promise<MatchInfo> => {
    const match = await service.get(idOf(request));
    return match.info(match.slotOf(idsOf(await sessions.find(request, reply))));
  });

  app.post('/api/matches/:id/join', limited, async (request: MatchRequest, reply) => {
    const id = idOf(request);
    await service.get(id);
    const [identity, viewer] = await sessions.identify(request, reply);
    const match = await service.join(id, identity, viewer);
    await lobby.withdrawOwn(viewer, id);
    return match.info(match.slotOf(idsOf(viewer)));
  });

  app.post('/api/matches/:id/cancel', async (request: MatchRequest) => {
    const match = await service.get(idOf(request));
    const slot = match.slotOf(idsOf(await sessions.find(request)));
    if (slot === null) throw new AppError('notAllowed');
    await match.cancelInvitation();
    return match.info(slot);
  });

  app.post('/api/matches/:id/decline', async (request: MatchRequest) => {
    await service.decline(idOf(request), (await sessions.needUser(request)).id);
    return {};
  });

  app.post('/api/matches/:id/rematch', limited, async (request: MatchRequest) => {
    return { id: await service.rematch(idOf(request), await sessions.find(request)) };
  });

  app.get('/api/matches/:id/transcript', async (request: MatchRequest): Promise<Transcript> => {
    const transcript = (await service.get(idOf(request))).transcript();
    if (!transcript) throw new AppError('notAllowed');
    return transcript;
  });

  app.get('/api/matches/:id/record', async (request: MatchRequest): Promise<MatchRecord> => {
    const record = (await service.get(idOf(request))).record();
    if (!record) throw new AppError('notAllowed');
    return record;
  });

  const open = new Map<string, number>();
  const seats = new WeakMap<FastifyRequest, { match: LiveMatch; slot: Player | null }>();
  app.get(
    '/api/matches/:id/socket',
    {
      websocket: true,
      config: { rateLimit: { max: options.socketsPerMinute, timeWindow: 60_000 } },
      preValidation: async (request: MatchRequest) => {
        const viewer = await sessions.find(request);
        const match = await service.get(idOf(request));
        const slot = match.slotOf(idsOf(viewer));
        if (slot === null && !match.canBeWatched()) throw new AppError('notAllowed');
        const count = open.get(request.ip) ?? 0;
        if (count >= socketsPerAddress || !match.hasRoom(slot)) throw new AppError('tooMany');
        seats.set(request, { match, slot });
      },
    },
    (socket, request) => {
      const seat = seats.get(request);
      if (!seat) {
        socket.close(CLOSE_POLICY);
        return;
      }
      const { ip } = request;
      open.set(ip, (open.get(ip) ?? 0) + 1);
      socket.on('close', () => {
        const left = (open.get(ip) ?? 0) - 1;
        if (left > 0) open.set(ip, left);
        else open.delete(ip);
      });
      serveSocket(socket, seat.match, seat.slot, request, options);
    },
  );
  return () => [...open.values()].reduce((sum, count) => sum + count, 0);
}

function serveSocket(
  socket: WebSocket,
  match: LiveMatch,
  slot: Player | null,
  request: FastifyRequest,
  { messagesPerSecond, metrics }: Options,
): void {
  const connection: Connection = {
    send: (message) => {
      if (socket.readyState !== socket.OPEN) return;
      if (socket.bufferedAmount > MAX_BUFFERED_BYTES) socket.terminate();
      else socket.send(JSON.stringify(message));
    },
    close: () => {
      socket.close(CLOSE_RESTART);
    },
  };

  const burst = messagesPerSecond * BURST_SECONDS;
  let tokens = burst;
  let refilledAt = Date.now();
  const allowed = (): boolean => {
    const now = Date.now();
    tokens = Math.min(burst, tokens + ((now - refilledAt) / 1000) * messagesPerSecond);
    refilledAt = now;
    return --tokens >= 0;
  };

  socket.on('message', (data: Buffer, isBinary) => {
    let parsed;
    try {
      parsed = isBinary ? null : clientMessageSchema.safeParse(JSON.parse(data.toString('utf8')));
    } catch {
      parsed = null;
    }
    // Someone who watches has nothing to say.
    if (slot === null || !parsed?.success || !allowed()) {
      socket.close(CLOSE_POLICY);
      return;
    }
    const message = parsed.data;
    const startedAt = performance.now();
    match.receive(slot, connection, message).then(
      () => {
        metrics.message(message.type, startedAt);
      },
      (error: unknown) => {
        metrics.error('match');
        // Never log the message itself, because it can hold a seed.
        request.log.error({ err: error }, 'Could not handle a match message');
        socket.close(CLOSE_RESTART);
      },
    );
  });
  socket.on('error', (error) => {
    request.log.info({ err: error }, 'WebSocket error');
  });
  socket.on('close', () => {
    match.disconnect(slot, connection);
  });
  match.connect(slot, connection);
}
