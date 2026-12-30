import {
  adminGamesQuerySchema,
  matchIdSchema,
  reportGameSchema,
  type AdminGames,
  type DeviceGame,
} from '@opentavli/protocol';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { AppError } from '../errors.ts';
import type { Sessions } from '../sessions.ts';
import type { DeviceGames } from './device-games.ts';
import type { GameList } from './game-list.ts';

interface Options {
  games: DeviceGames;
  list: GameList;
  sessions: Sessions;
  reportsPerMinute: number;
}

type IdRequest = FastifyRequest<{ Params: { id: string } }>;

export function registerGameRoutes(app: FastifyInstance, options: Options): void {
  const { games, list, sessions, reportsPerMinute } = options;
  const limited = { config: { rateLimit: { max: reportsPerMinute, timeWindow: 60_000 } } };
  const idOf = (request: IdRequest): string => {
    const id = matchIdSchema.safeParse(request.params.id);
    if (!id.success) throw new AppError('notFound');
    return id.data;
  };
  const needAdmin = async (request: FastifyRequest): Promise<void> => {
    if (!(await sessions.needMember(request)).admin) throw new AppError('notAllowed');
  };

  /** From the browser in which a match against the computer runs. It needs no account. */
  app.post('/api/device-games/:id', limited, async (request: IdRequest) => {
    const id = idOf(request);
    const report = reportGameSchema.parse(request.body);
    const { user } = await sessions.find(request);
    return { count: await games.report(id, user?.id ?? null, report) };
  });

  app.get('/api/admin/games', async (request, reply): Promise<AdminGames> => {
    await needAdmin(request);
    void reply.header('cache-control', 'no-store');
    return list.page(adminGamesQuerySchema.parse(request.query));
  });

  app.get('/api/admin/device-games/:id', async (request: IdRequest, reply): Promise<DeviceGame> => {
    await needAdmin(request);
    void reply.header('cache-control', 'no-store');
    return games.get(idOf(request));
  });
}
