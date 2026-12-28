import type { WebSocket } from '@fastify/websocket';
import {
  clientMessageSchema,
  createMatchSchema,
  matchIdSchema,
  type MatchInfo,
  type Transcript,
} from '@opentavli/protocol';
import type { Player } from '@opentavli/rules';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { AppError } from './errors.ts';
import type { Connection, LiveMatch } from './matches/live-match.ts';
import type { MatchService } from './matches/match-service.ts';
import type { GuestSessions } from './sessions.ts';

interface Options {
  service: MatchService;
  sessions: GuestSessions;
  /** Requests per minute and address that create or join matches. */
  joinsPerMinute: number;
  /** Messages per second and connection, on average. */
  messagesPerSecond: number;
}

type MatchRequest = FastifyRequest<{ Params: { id: string } }>;

/** A connection may send this many seconds' worth of messages at once. */
const BURST_SECONDS = 4;

const CLOSE_POLICY = 1008;
const CLOSE_RESTART = 1012;
/** A client that has not read this much is too slow, and gets a fresh start by reconnecting. */
const MAX_BUFFERED_BYTES = 1_000_000;

export function registerMatchRoutes(app: FastifyInstance, options: Options): void {
  const { service, sessions, joinsPerMinute, messagesPerSecond } = options;
  const limited = { config: { rateLimit: { max: joinsPerMinute, timeWindow: 60_000 } } };
  const idOf = (request: MatchRequest): string => {
    const id = matchIdSchema.safeParse(request.params.id);
    if (!id.success) throw new AppError('notFound');
    return id.data;
  };

  app.post('/api/matches', limited, async (request, reply): Promise<{ id: string }> => {
    const body = createMatchSchema.parse(request.body);
    const guestId = await sessions.findOrCreate(request, reply);
    const id = await service.create(guestId, body);
    if (id === null) throw new AppError('unavailable');
    void reply.code(201);
    return { id };
  });

  app.get('/api/matches/:id', async (request: MatchRequest, reply): Promise<MatchInfo> => {
    const match = await service.get(idOf(request));
    return match.info(match.slotOf(await sessions.find(request, reply)));
  });

  app.post('/api/matches/:id/join', limited, async (request: MatchRequest, reply) => {
    const id = idOf(request);
    await service.get(id);
    const guestId = await sessions.findOrCreate(request, reply);
    const match = await service.join(id, guestId);
    return match.info(match.slotOf(guestId));
  });

  app.post('/api/matches/:id/cancel', async (request: MatchRequest) => {
    const match = await service.get(idOf(request));
    const slot = match.slotOf(await sessions.find(request));
    if (slot === null) throw new AppError('notAllowed');
    await match.cancelInvitation();
    return match.info(slot);
  });

  app.post('/api/matches/:id/rematch', limited, async (request: MatchRequest) => {
    const guestId = await sessions.find(request);
    if (guestId === null) throw new AppError('notAllowed');
    return { id: await service.rematch(idOf(request), guestId) };
  });

  app.get('/api/matches/:id/transcript', async (request: MatchRequest): Promise<Transcript> => {
    const transcript = (await service.get(idOf(request))).transcript();
    if (!transcript) throw new AppError('notAllowed');
    return transcript;
  });

  const seats = new WeakMap<FastifyRequest, { match: LiveMatch; slot: Player }>();
  app.get(
    '/api/matches/:id/socket',
    {
      websocket: true,
      preValidation: async (request: MatchRequest) => {
        const guestId = await sessions.find(request);
        const match = await service.get(idOf(request));
        const slot = match.slotOf(guestId);
        if (slot === null) throw new AppError('notAllowed');
        seats.set(request, { match, slot });
      },
    },
    (socket, request) => {
      const seat = seats.get(request);
      if (seat) serveSocket(socket, seat.match, seat.slot, request, messagesPerSecond);
      else socket.close(CLOSE_POLICY);
    },
  );
}

function serveSocket(
  socket: WebSocket,
  match: LiveMatch,
  slot: Player,
  request: FastifyRequest,
  messagesPerSecond: number,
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
    if (!parsed?.success || !allowed()) {
      socket.close(CLOSE_POLICY);
      return;
    }
    match.receive(slot, connection, parsed.data).catch((error: unknown) => {
      // Never log the message itself, because it can hold a seed.
      request.log.error({ err: error }, 'Could not handle a match message');
      socket.close(CLOSE_RESTART);
    });
  });
  socket.on('error', (error) => {
    request.log.info({ err: error }, 'WebSocket error');
  });
  socket.on('close', () => {
    match.disconnect(slot, connection);
  });
  match.connect(slot, connection);
}
