import {
  accountSettingsSchema,
  confirmEmailSchema,
  deleteAccountSchema,
  emailSchema,
  forgotPasswordSchema,
  historyQuerySchema,
  ratingCategorySchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  type HistoryPage,
  type Me,
  type Profile,
  type RatingHistory,
} from '@opentavli/protocol';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from '../errors.ts';
import type { MatchService } from '../matches/match-service.ts';
import { active } from '../moderation/moderation.ts';
import { hashToken, type Sessions } from '../sessions.ts';
import type { Settings } from '../admin/settings.ts';
import type { Accounts } from './accounts.ts';
import type { Profiles } from './profiles.ts';

interface Options {
  accounts: Accounts;
  profiles: Profiles;
  sessions: Sessions;
  service: MatchService;
  settings: Settings;
  /** Requests per minute and address with a password or a link from an email. */
  attemptsPerMinute: number;
  /** Requests per hour and address that send an email. */
  mailsPerHour: number;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** Per email address, whether or not it has an account. */
const SIGN_INS_PER_QUARTER = 10;
const MAILS_PER_ADDRESS_AND_HOUR = 5;
/** Per address. Changes of the language and of what emails to get. */
const CHANGES_PER_MINUTE = 60;

export function registerAccountRoutes(app: FastifyInstance, options: Options): void {
  const { accounts, profiles, sessions, service, attemptsPerMinute, mailsPerHour } = options;
  const limited = { config: { rateLimit: { max: attemptsPerMinute, timeWindow: MINUTE } } };
  const mailing = { config: { rateLimit: { max: mailsPerHour, timeWindow: HOUR } } };

  /** Counts requests about one email address, which Redis only sees as a hash. */
  const limitPerEmail = (name: string, max: number, timeWindow: number) => {
    const check = app.createRateLimit({
      max,
      timeWindow,
      keyGenerator: (request) => {
        const { email } = request.body as { email: unknown };
        return `${name}:${hashToken(emailSchema.parse(email))}`;
      },
    });
    return async (request: FastifyRequest): Promise<void> => {
      const result = await check(request);
      if (!result.isAllowed && result.isExceeded) throw new AppError('tooMany');
    };
  };
  const limitSignIns = limitPerEmail('sign-in', SIGN_INS_PER_QUARTER, 15 * MINUTE);
  const limitMails = limitPerEmail('mail', MAILS_PER_ADDRESS_AND_HOUR, HOUR);

  const done = (reply: FastifyReply) => {
    void reply.code(202);
    return {};
  };

  app.get('/api/account', async (request, reply): Promise<Me> => {
    void reply.header('cache-control', 'no-store');
    const { user } = await sessions.find(request, reply);
    if (!user) return { account: null };
    const { name, email, moderator, admin, mutedUntil, suspendedUntil, locale, inviteMails } = user;
    return {
      account: {
        name,
        email,
        moderator,
        admin,
        mutedUntil: active(mutedUntil),
        suspendedUntil: active(suspendedUntil),
        locale,
        inviteMails,
      },
    };
  });

  app.post('/api/account/sign-up', mailing, async (request, reply) => {
    const body = signUpSchema.parse(request.body);
    if (!options.settings.current.signUps) throw new AppError('off');
    await limitMails(request);
    await accounts.signUp(body);
    return done(reply);
  });

  app.post('/api/account/confirm', limited, async (request, reply) => {
    const { token, password } = confirmEmailSchema.parse(request.body);
    await sessions.signIn(reply, await accounts.confirm(token, password));
    return {};
  });

  app.post('/api/account/sign-in', limited, async (request, reply) => {
    const body = signInSchema.parse(request.body);
    await limitSignIns(request);
    await sessions.signIn(reply, await accounts.signIn(body));
    return {};
  });

  app.post('/api/account/sign-out', async (request, reply) => {
    await sessions.signOut(request, reply);
    return {};
  });

  const changing = { config: { rateLimit: { max: CHANGES_PER_MINUTE, timeWindow: MINUTE } } };
  app.post('/api/account/settings', changing, async (request) => {
    const settings = accountSettingsSchema.parse(request.body);
    await accounts.change((await sessions.needUser(request)).id, settings);
    return {};
  });

  app.post('/api/account/forgot-password', mailing, async (request, reply) => {
    const { email, locale } = forgotPasswordSchema.parse(request.body);
    await limitMails(request);
    await accounts.forgotPassword(email, locale);
    return done(reply);
  });

  app.post('/api/account/reset-password', limited, async (request, reply) => {
    const { token, password } = resetPasswordSchema.parse(request.body);
    await sessions.signIn(reply, await accounts.resetPassword(token, password));
    return {};
  });

  app.get('/api/account/export', limited, async (request, reply) => {
    const { id } = await sessions.needUser(request);
    void reply
      .header('cache-control', 'no-store')
      .header('content-disposition', 'attachment; filename="account.json"')
      .type('application/json');
    return JSON.stringify(await profiles.export(id), null, 2);
  });

  app.post('/api/account/delete', limited, async (request, reply) => {
    const { password } = deleteAccountSchema.parse(request.body);
    const { id } = await sessions.needUser(request);
    await accounts.checkPassword(id, password);
    const invitedTo = await service.invitationsFor(id);
    await service.withdraw([...(await accounts.openInvitations(id)), ...invitedTo]);
    await accounts.delete(id);
    await sessions.signOut(request, reply);
    return {};
  });

  type NameRequest = FastifyRequest<{ Params: { name: string } }>;
  app.get('/api/players/:name', (request: NameRequest): Promise<Profile> =>
    profiles.profile(request.params.name),
  );
  app.get('/api/players/:name/matches', (request: NameRequest): Promise<HistoryPage> =>
    profiles.history(request.params.name, historyQuerySchema.parse(request.query)),
  );
  app.get(
    '/api/players/:name/ratings/:category',
    (
      request: FastifyRequest<{ Params: { name: string; category: string } }>,
    ): Promise<RatingHistory> =>
      profiles.ratingHistory(
        request.params.name,
        ratingCategorySchema.parse(request.params.category),
      ),
  );
}
