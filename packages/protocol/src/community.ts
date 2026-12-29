import { z } from 'zod';
import { CLOCK_PRESETS, TOURNAMENT_CLOCKS } from './clock.ts';
import { LOCALES } from './config.ts';
import { chatMessageSchema, cleanText, liveMatchSchema, matchIdSchema } from './online.ts';
import { RATING_CATEGORIES, ratingSchema } from './ratings.ts';
import { matchFormatSchema } from './rules-schemas.ts';

const moment = z.iso.datetime();

// Following and blocking

/** What the person asking has chosen about another account. */
export const relationSchema = z.object({ following: z.boolean(), blocked: z.boolean() });
export type Relation = z.infer<typeof relationSchema>;
export const setRelationSchema = z.object({ on: z.boolean() });

export const connectionsSchema = z.object({
  following: z.array(
    z.object({
      name: z.string(),
      /** A match that everyone may watch. */
      playing: matchIdSchema.nullable(),
    }),
  ),
  blocked: z.array(z.object({ name: z.string() })),
});
export type Connections = z.infer<typeof connectionsSchema>;

// Leaderboards

export const leaderSchema = z.object({
  rank: z.int(),
  name: z.string(),
  value: z.int(),
  matches: z.int(),
});
export type Leader = z.infer<typeof leaderSchema>;
export const leaderboardSchema = z.object({
  leaders: z.array(leaderSchema),
  /** The place of the person asking, if it is not in the list. */
  own: leaderSchema.nullable(),
});
export type Leaderboard = z.infer<typeof leaderboardSchema>;

// All players

/** By name, by the date of joining, or by one of the ratings. */
export const PLAYER_ORDERS = ['name', 'joined', ...RATING_CATEGORIES] as const;
export type PlayerOrder = (typeof PLAYER_ORDERS)[number];
export const PLAYERS_PER_PAGE = 50;

export const playersQuerySchema = z.object({
  /** The start of a name. */
  search: z
    .string()
    .regex(/^[0-9A-Za-z_-]{0,20}$/)
    .default(''),
  order: z.enum(PLAYER_ORDERS).default('name'),
  /** Counted from 1. */
  page: z.coerce.number().int().min(1).max(100_000).default(1),
});
export type PlayersQuery = z.infer<typeof playersQuerySchema>;

export const listedPlayerSchema = z.object({
  name: z.string(),
  joinedAt: moment,
  /** In the order of RATING_CATEGORIES. Null without a rated match. */
  ratings: z.array(ratingSchema.nullable()),
});
export type ListedPlayer = z.infer<typeof listedPlayerSchema>;
export const playerListSchema = z.object({
  players: z.array(listedPlayerSchema),
  /** How many there are on all pages. */
  total: z.int(),
});
export type PlayerList = z.infer<typeof playerListSchema>;

// Notifications

/** The services of browser makers that pass notifications on. The server sends to no other place. */
export const PUSH_HOSTS =
  /^(fcm\.googleapis\.com|jmt17\.google\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[0-9a-z-]+\.notify\.windows\.com)$/;

export const pushSubscriptionSchema = z.object({
  endpoint: z
    .url({ protocol: /^https$/, hostname: PUSH_HOSTS })
    .max(1000)
    // No user name and no other port.
    .regex(/^https:\/\/[^/:@]+\//),
  keys: z.object({
    p256dh: z.string().regex(/^[0-9A-Za-z_-]{80,100}={0,2}$/),
    auth: z.string().regex(/^[0-9A-Za-z_-]{16,40}={0,2}$/),
  }),
});
export const subscribeSchema = z.object({
  subscription: pushSubscriptionSchema,
  /** The language of the notifications. */
  locale: z.enum(LOCALES),
});
export type Subscribe = z.infer<typeof subscribeSchema>;
export const unsubscribeSchema = z.object({ endpoint: z.string().max(1000) });
/** Null when the server does not send notifications. */
export const pushKeySchema = z.object({ key: z.string().nullable() });

/** Who runs this site, for its privacy notice. Null when the server was not told. */
export const operatorSchema = z.object({
  operator: z.object({ name: z.string(), address: z.string(), email: z.string() }).nullable(),
});
export type Operator = NonNullable<z.infer<typeof operatorSchema>['operator']>;

/** What the server sends to a browser, which shows it. */
export const notificationSchema = z.object({
  title: z.string(),
  body: z.string(),
  matchId: matchIdSchema,
});
export type Notification = z.infer<typeof notificationSchema>;

// Arena tournaments

/** In minutes. */
export const TOURNAMENT_LENGTHS = [30, 60, 90, 120, 180] as const;
export const MAX_TOURNAMENT_AHEAD_MS = 14 * 24 * 60 * 60 * 1000;
export const POINTS_FOR_WIN = 2;
export const POINTS_FOR_DRAW = 1;

export const createTournamentSchema = z.object({
  format: matchFormatSchema,
  clock: z.enum(TOURNAMENT_CLOCKS),
  rated: z.boolean(),
  startsAt: moment,
  minutes: z.union(TOURNAMENT_LENGTHS.map((length) => z.literal(length))),
});
export type CreateTournament = z.infer<typeof createTournamentSchema>;

/** finishing: no new matches, but the last ones are still being played. */
export const tournamentStatusSchema = z.enum([
  'planned',
  'running',
  'finishing',
  'finished',
  'cancelled',
]);
export type TournamentStatus = z.infer<typeof tournamentStatusSchema>;

export const tournamentSchema = z.object({
  id: matchIdSchema,
  status: tournamentStatusSchema,
  format: matchFormatSchema,
  clock: z.enum(CLOCK_PRESETS),
  rated: z.boolean(),
  startsAt: moment,
  endsAt: moment,
  /** Null after the account has been deleted. */
  createdBy: z.string().nullable(),
  players: z.int(),
});
export type Tournament = z.infer<typeof tournamentSchema>;
export const tournamentsSchema = z.object({ tournaments: z.array(tournamentSchema) });

export const standingSchema = z.object({
  rank: z.int(),
  name: z.string(),
  rating: ratingSchema,
  points: z.int(),
  wins: z.int(),
  draws: z.int(),
  losses: z.int(),
  /** Whether the player takes part in the pairing now. */
  active: z.boolean(),
});
export type Standing = z.infer<typeof standingSchema>;

export const tournamentPageSchema = z.object({
  tournament: tournamentSchema,
  standings: z.array(standingSchema),
  matches: z.array(liveMatchSchema),
  /** Null for someone who has not joined. */
  you: z
    .object({
      standing: standingSchema,
      /** The match to play now. */
      matchId: matchIdSchema.nullable(),
    })
    .nullable(),
  mayCancel: z.boolean(),
});
export type TournamentPage = z.infer<typeof tournamentPageSchema>;

// Reports and moderation

export const REPORT_REASONS = ['chat', 'cheating', 'name', 'other'] as const;
export const MAX_REPORT_LENGTH = 500;
const longText = z
  .string()
  .max(4 * MAX_REPORT_LENGTH)
  .transform(cleanText)
  .pipe(z.string().max(MAX_REPORT_LENGTH));

export const createReportSchema = z.object({
  name: z.string().max(20),
  reason: z.enum(REPORT_REASONS),
  text: longText,
  /** The match in which it happened. Its chat is attached to the report. */
  matchId: matchIdSchema.optional(),
});
export type CreateReport = z.infer<typeof createReportSchema>;

/** How closely someone's choices follow the engine, over several rated matches. */
export const signalSchema = z.object({
  matches: z.int(),
  /** Turns with a real choice. */
  decisions: z.int(),
  /** The share of them in which the engine's first choice was played. */
  agreement: z.number(),
  /** The average points given away. */
  averageLoss: z.number(),
  /** How much the time for a turn varies, relative to its average. */
  timeVariation: z.number(),
});
export type Signal = z.infer<typeof signalSchema>;

export const reportSchema = z.object({
  id: z.uuid(),
  at: moment,
  /** engine: made by the server because of a signal, for a person to look at. */
  reason: z.enum([...REPORT_REASONS, 'engine']),
  text: z.string(),
  /** Null for a report by the server, or from an account that was deleted. */
  reporter: z.string().nullable(),
  target: z.string(),
  matchId: matchIdSchema.nullable(),
  /** The slot of the reported player in that match. */
  slot: z.union([z.literal(0), z.literal(1)]).nullable(),
  chat: z.array(chatMessageSchema),
  signal: signalSchema.nullable(),
});
export type Report = z.infer<typeof reportSchema>;
export const reportsSchema = z.object({ reports: z.array(reportSchema) });

export const resolveReportSchema = z.object({ upheld: z.boolean() });

export const SANCTIONS = ['mute', 'suspend'] as const;
/** In days. Null has no end, and 0 lifts it. */
export const SANCTION_DAYS = [0, 1, 7, 30, null] as const;
export const sanctionSchema = z.object({
  type: z.enum(SANCTIONS),
  days: z.union([z.literal(0), z.literal(1), z.literal(7), z.literal(30), z.null()]),
  note: longText,
});
export type Sanction = z.infer<typeof sanctionSchema>;

export const auditActionSchema = z.enum([
  'mute',
  'unmute',
  'suspend',
  'unsuspend',
  'upholdReport',
  'dismissReport',
  'cancelTournament',
  'appoint',
  'dismiss',
]);
export type AuditAction = z.infer<typeof auditActionSchema>;

export const auditEntrySchema = z.object({
  id: z.int(),
  at: moment,
  /** Null for the person who runs the server, and for deleted accounts. */
  moderator: z.string().nullable(),
  action: auditActionSchema,
  target: z.string().nullable(),
  /** When a mute or suspension ends. */
  until: moment.nullable(),
  note: z.string(),
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;
export const auditSchema = z.object({ entries: z.array(auditEntrySchema), more: z.boolean() });
export type Audit = z.infer<typeof auditSchema>;

/** What moderators see about an account. */
export const caseSchema = z.object({
  moderator: z.boolean(),
  mutedUntil: moment.nullable(),
  suspendedUntil: moment.nullable(),
  signal: signalSchema.nullable(),
  entries: z.array(auditEntrySchema),
});
export type Case = z.infer<typeof caseSchema>;

/** The date of a mute or suspension without an end. */
export const FOREVER = '9999-12-31T00:00:00.000Z';
