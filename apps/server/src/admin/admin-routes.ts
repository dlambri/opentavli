import {
  adminConfirmSchema,
  adminQuerySchema,
  adminResetSchema,
  adminSwitchSchema,
  siteSettingsSchema,
  type AdminAccounts,
  type AdminState,
} from '@opentavli/protocol';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Accounts } from '../accounts/accounts.ts';
import { AppError } from '../errors.ts';
import type { Sessions, User } from '../sessions.ts';
import type { Admin } from './admin.ts';
import type { Settings } from './settings.ts';

interface Options {
  admin: Admin;
  accounts: Accounts;
  settings: Settings;
  sessions: Sessions;
  /** What the server is doing now. */
  load: () => { matches: number; connections: number };
  /** Stops the server, which something else then starts again. */
  restart: (() => void) | undefined;
  /** Requests per minute and address with a password. */
  attemptsPerMinute: number;
  changesPerMinute: number;
}

type NameRequest = FastifyRequest<{ Params: { name: string } }>;

export function registerAdminRoutes(app: FastifyInstance, options: Options): void {
  const { admin, accounts, settings, sessions, load, restart } = options;
  const startedAt = new Date().toISOString();
  const rateLimited = (max: number) => ({ config: { rateLimit: { max, timeWindow: 60_000 } } });
  const limited = rateLimited(options.changesPerMinute);
  const confirmed = rateLimited(options.attemptsPerMinute);

  const needAdmin = async (request: FastifyRequest): Promise<User> => {
    const user = await sessions.needMember(request);
    if (!user.admin) throw new AppError('notAllowed');
    return user;
  };
  /** For what cannot be undone, or stops everyone. */
  const needPassword = async (request: FastifyRequest): Promise<User> => {
    const user = await needAdmin(request);
    await accounts.checkPassword(user.id, adminConfirmSchema.parse(request.body).password);
    return user;
  };

  app.get('/api/site', (_request, reply) => {
    void reply.header('cache-control', 'no-store');
    return settings.site();
  });

  app.get('/api/admin', async (request, reply): Promise<AdminState> => {
    await needAdmin(request);
    void reply.header('cache-control', 'no-store');
    return {
      settings: settings.current,
      startedAt,
      ...load(),
      accounts: await admin.count(),
      canRestart: restart !== undefined,
    };
  });

  // The search can be an email address, so it must not be in the address, which is logged.
  app.post('/api/admin/accounts/search', limited, async (request): Promise<AdminAccounts> => {
    await needAdmin(request);
    return admin.accounts(adminQuerySchema.parse(request.body));
  });

  app.post('/api/admin/settings', limited, async (request) => {
    const user = await needAdmin(request);
    await admin.setSettings(user, siteSettingsSchema.parse(request.body));
    return {};
  });

  app.post('/api/admin/accounts/:name/moderator', limited, async (request: NameRequest) => {
    const user = await needAdmin(request);
    const { on } = adminSwitchSchema.parse(request.body);
    await admin.setModerator(user, request.params.name, on);
    return {};
  });

  app.post('/api/admin/accounts/:name/disabled', limited, async (request: NameRequest) => {
    const user = await needAdmin(request);
    const { on } = adminSwitchSchema.parse(request.body);
    await admin.setDisabled(user, request.params.name, on);
    return {};
  });

  app.post('/api/admin/accounts/:name/reset-password', limited, async (request: NameRequest) => {
    const user = await needAdmin(request);
    const { locale } = adminResetSchema.parse(request.body);
    await admin.resetPassword(user, request.params.name, locale);
    return {};
  });

  app.post('/api/admin/accounts/:name/delete', confirmed, async (request: NameRequest) => {
    await admin.delete(await needPassword(request), request.params.name);
    return {};
  });

  app.post('/api/admin/restart', confirmed, async (request, reply) => {
    const user = await needPassword(request);
    if (!restart) throw new AppError('unavailable');
    await admin.noteRestart(user);
    // The answer has to leave first.
    reply.raw.once('finish', restart);
    return {};
  });
}
