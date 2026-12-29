import {
  createReportSchema,
  createTournamentSchema,
  matchIdSchema,
  ratingCategorySchema,
  resolveReportSchema,
  sanctionSchema,
  setRelationSchema,
  playersQuerySchema,
  subscribeSchema,
  unsubscribeSchema,
  type Audit,
  type Case,
  type Connections,
  type Leaderboard,
  type PlayerList,
  type Relation,
  type Report,
  type Tournament,
  type TournamentPage,
} from '@opentavli/protocol';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { Settings } from '../admin/settings.ts';
import { AppError } from '../errors.ts';
import type { Moderation } from '../moderation/moderation.ts';
import type { Notifications } from '../notifications/notifications.ts';
import type { Sessions, User } from '../sessions.ts';
import type { Tournaments } from '../tournaments/tournaments.ts';
import type { Social } from './social.ts';

interface Options {
  social: Social;
  notifications: Notifications;
  tournaments: Tournaments;
  moderation: Moderation;
  sessions: Sessions;
  settings: Settings;
  /** Requests per minute and address that change something. */
  changesPerMinute: number;
  /** Reports per hour and address. */
  reportsPerHour: number;
}

type NameRequest = FastifyRequest<{ Params: { name: string } }>;
type IdRequest = FastifyRequest<{ Params: { id: string } }>;

const auditQuerySchema = z.object({ before: z.coerce.number().int().positive().optional() });

export function registerCommunityRoutes(app: FastifyInstance, options: Options): void {
  const { social, notifications, tournaments, moderation, sessions, settings } = options;
  const limited = {
    config: { rateLimit: { max: options.changesPerMinute, timeWindow: 60_000 } },
  };
  const reporting = {
    config: { rateLimit: { max: options.reportsPerHour, timeWindow: 60 * 60_000 } },
  };
  const idOf = (request: IdRequest): string => {
    const id = matchIdSchema.safeParse(request.params.id);
    if (!id.success) throw new AppError('notFound');
    return id.data;
  };
  const needModerator = async (request: FastifyRequest): Promise<User> => {
    const user = await sessions.needMember(request);
    if (!user.moderator && !user.admin) throw new AppError('notAllowed');
    return user;
  };

  // Following and blocking

  app.get('/api/connections', async (request): Promise<Connections> =>
    social.connections((await sessions.needUser(request)).id),
  );
  app.get('/api/players/:name/relation', async (request: NameRequest): Promise<Relation> =>
    social.relation((await sessions.needUser(request)).id, request.params.name),
  );
  app.post(
    '/api/players/:name/follow',
    limited,
    async (request: NameRequest): Promise<Relation> => {
      const { on } = setRelationSchema.parse(request.body);
      return social.follow((await sessions.needMember(request)).id, request.params.name, on);
    },
  );
  app.post('/api/players/:name/block', limited, async (request: NameRequest): Promise<Relation> => {
    const { on } = setRelationSchema.parse(request.body);
    return social.block((await sessions.needUser(request)).id, request.params.name, on);
  });

  app.get('/api/players', async (request): Promise<PlayerList> =>
    social.players(playersQuerySchema.parse(request.query)),
  );

  // Notifications

  app.get('/api/notifications/key', () => ({ key: notifications.publicKey }));
  app.post('/api/notifications/subscribe', limited, async (request) => {
    const body = subscribeSchema.parse(request.body);
    await notifications.subscribe((await sessions.needMember(request)).id, body);
    return {};
  });
  app.post('/api/notifications/unsubscribe', limited, async (request) => {
    const { endpoint } = unsubscribeSchema.parse(request.body);
    await notifications.unsubscribe((await sessions.needUser(request)).id, endpoint);
    return {};
  });

  // Leaderboards

  app.get(
    '/api/leaderboards/:category',
    async (request: FastifyRequest<{ Params: { category: string } }>): Promise<Leaderboard> => {
      const category = ratingCategorySchema.parse(request.params.category);
      const { user } = await sessions.find(request);
      return social.leaderboard(category, user?.id ?? null);
    },
  );

  // Tournaments

  app.get('/api/tournaments', async (): Promise<{ tournaments: Tournament[] }> => ({
    tournaments: await tournaments.list(),
  }));
  app.post('/api/tournaments', limited, async (request, reply): Promise<{ id: string }> => {
    const body = createTournamentSchema.parse(request.body);
    const user = await sessions.needMember(request);
    if (!settings.current.tournaments && !user.moderator && !user.admin) throw new AppError('off');
    const id = await tournaments.create(user, body);
    void reply.code(201);
    return { id };
  });
  app.get('/api/tournaments/:id', async (request: IdRequest, reply): Promise<TournamentPage> => {
    void reply.header('cache-control', 'no-store');
    const { user } = await sessions.find(request);
    return tournaments.page(idOf(request), user);
  });
  app.post('/api/tournaments/:id/join', limited, async (request: IdRequest) => {
    await tournaments.join(idOf(request), await sessions.needMember(request));
    return {};
  });
  app.post('/api/tournaments/:id/leave', limited, async (request: IdRequest) => {
    await tournaments.leave(idOf(request), (await sessions.needUser(request)).id);
    return {};
  });
  app.post('/api/tournaments/:id/cancel', limited, async (request: IdRequest) => {
    await tournaments.cancel(idOf(request), await sessions.needMember(request));
    return {};
  });

  // Reports and moderation

  app.post('/api/reports', reporting, async (request, reply) => {
    const body = createReportSchema.parse(request.body);
    await moderation.report(await sessions.needMember(request), body);
    void reply.code(201);
    return {};
  });
  app.get('/api/moderation/reports', async (request): Promise<{ reports: Report[] }> => {
    await needModerator(request);
    return { reports: await moderation.openReports() };
  });
  app.post('/api/moderation/reports/:id/close', async (request: IdRequest) => {
    const moderator = await needModerator(request);
    const { upheld } = resolveReportSchema.parse(request.body);
    await moderation.closeReport(moderator, z.uuid().parse(request.params.id), upheld);
    return {};
  });
  app.get('/api/moderation/audit', async (request): Promise<Audit> => {
    await needModerator(request);
    return moderation.audit(auditQuerySchema.parse(request.query).before);
  });
  app.get('/api/moderation/players/:name', async (request: NameRequest): Promise<Case> => {
    await needModerator(request);
    return moderation.case(request.params.name);
  });
  app.post(
    '/api/moderation/players/:name/sanction',
    async (request: NameRequest): Promise<Case> => {
      const moderator = await needModerator(request);
      return moderation.sanction(
        moderator,
        request.params.name,
        sanctionSchema.parse(request.body),
      );
    },
  );
}
