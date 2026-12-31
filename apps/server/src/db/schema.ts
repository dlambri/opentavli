import type {
  AuditAction,
  ChatContent,
  ChatMessage,
  ClockPreset,
  ClockSettings,
  ComputerLevel,
  Locale,
  LoggedAction,
  MatchStatus,
  RatingCategory,
  Report,
  Signal,
  SiteSettings,
} from '@opentavli/protocol';
import type { MatchFormat, PlayAction, RuleConfig } from '@opentavli/rules';
import { sql } from 'drizzle-orm';
import {
  bigint,
  bigserial,
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const time = (name: string) => timestamp(name, { withTimezone: true });

export const guests = pgTable('guests', {
  id: uuid('id').primaryKey(),
  /** SHA-256 of the cookie's token, so that a leaked table gives no access. */
  tokenHash: text('token_hash').notNull().unique(),
  createdAt: time('created_at').notNull().defaultNow(),
  expiresAt: time('expires_at').notNull(),
});

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey(),
    name: text('name').notNull(),
    /** Always in lower case. */
    email: text('email').notNull().unique(),
    /** Argon2id with its parameters and salt. */
    passwordHash: text('password_hash').notNull(),
    createdAt: time('created_at').notNull().defaultNow(),
    /** Null until the email address is confirmed. Such an account cannot be used. */
    verifiedAt: time('verified_at'),
    /** Set by an administrator, or from the command line of the server. */
    moderator: boolean('moderator').notNull().default(false),
    /** Set only from the command line of the server. */
    admin: boolean('admin').notNull().default(false),
    /** Set by an administrator. Nobody can use such an account. */
    disabledAt: time('disabled_at'),
    /** Until then the account cannot write in chats. */
    mutedUntil: time('muted_until'),
    /** Until then the account cannot play, chat or report. */
    suspendedUntil: time('suspended_until'),
    /** The language of emails that nobody asks for on a page. Null until a browser tells it. */
    locale: text('locale').$type<Locale>(),
    /** Whether invitations by name also come by email. */
    inviteMails: boolean('invite_mails').notNull().default(true),
  },
  (table) => [uniqueIndex('users_name').on(sql`lower(${table.name})`)],
);

export const sessions = pgTable(
  'sessions',
  {
    /** SHA-256 of the cookie's token. */
    tokenHash: text('token_hash').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: time('created_at').notNull().defaultNow(),
    expiresAt: time('expires_at').notNull(),
  },
  (table) => [index('sessions_user').on(table.userId)],
);

/** Links that were sent by email. */
export const emailTokens = pgTable(
  'email_tokens',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    purpose: text('purpose').$type<'confirm' | 'reset'>().notNull(),
    expiresAt: time('expires_at').notNull(),
  },
  (table) => [index('email_tokens_user').on(table.userId)],
);

/** Arena tournaments. Their status and standings follow from the times and the matches. */
export const tournaments = pgTable(
  'tournaments',
  {
    id: text('id').primaryKey(),
    format: jsonb('format').$type<MatchFormat>().notNull(),
    clock: text('clock').$type<ClockPreset>().notNull(),
    rated: boolean('rated').notNull(),
    startsAt: time('starts_at').notNull(),
    endsAt: time('ends_at').notNull(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: time('created_at').notNull().defaultNow(),
    cancelledAt: time('cancelled_at'),
  },
  (table) => [
    index('tournaments_end').on(table.endsAt),
    index('tournaments_creator').on(table.createdBy),
  ],
);

export const tournamentPlayers = pgTable(
  'tournament_players',
  {
    tournamentId: text('tournament_id')
      .notNull()
      .references(() => tournaments.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    joinedAt: time('joined_at').notNull().defaultNow(),
    /** False after leaving, or after not appearing for a match. */
    active: boolean('active').notNull().default(true),
  },
  (table) => [
    primaryKey({ columns: [table.tournamentId, table.userId] }),
    index('tournament_players_user').on(table.userId),
  ],
);

export const matches = pgTable(
  'matches',
  {
    id: text('id').primaryKey(),
    status: text('status').$type<MatchStatus>().notNull(),
    format: jsonb('format').$type<MatchFormat>().notNull(),
    config: jsonb('config').$type<RuleConfig>().notNull(),
    /** Follows from the format, for searching. */
    category: text('category')
      .$type<RatingCategory>()
      .notNull()
      .generatedAlwaysAs(
        sql`CASE WHEN format->>'type' = 'tavli' THEN 'tavli' ELSE format->>'variant' END`,
      ),
    rated: boolean('rated').notNull().default(false),
    lobby: boolean('lobby').notNull().default(false),
    clock: text('clock').$type<ClockPreset>().notNull(),
    clockSettings: jsonb('clock_settings').$type<ClockSettings>().notNull(),
    rulesVersion: integer('rules_version').notNull(),
    diceVersion: integer('dice_version').notNull(),
    /** Secret until the match has finished. Never log it or send it earlier. */
    serverSeed: text('server_seed'),
    serverHash: text('server_hash'),
    rematchOf: text('rematch_of').unique(),
    tournamentId: text('tournament_id').references(() => tournaments.id),
    createdAt: time('created_at').notNull().defaultNow(),
    startedAt: time('started_at'),
    endedAt: time('ended_at'),
    /** The account that is meant to join, if the host has named one. */
    invitedId: uuid('invited_id').references(() => users.id, { onDelete: 'set null' }),
    /** How a finished match ended. No winner means a draw. */
    winner: smallint('winner').$type<0 | 1>(),
    scores: jsonb('scores').$type<[number, number]>(),
    endedBy: text('ended_by').$type<'play' | 'resignation' | 'timeout'>(),
    /** When the choices of a rated match were compared with the engine. */
    checkedAt: time('checked_at'),
  },
  (table) => [
    index('matches_status').on(table.status),
    index('matches_tournament').on(table.tournamentId),
    index('matches_invited').on(table.invitedId),
    index('matches_unchecked')
      .on(table.endedAt)
      .where(sql`${table.rated} AND ${table.status} = 'finished' AND ${table.checkedAt} IS NULL`),
  ],
);

export const matchPlayers = pgTable(
  'match_players',
  {
    matchId: text('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    slot: smallint('slot').$type<0 | 1>().notNull(),
    /** A guest or an account. Both are null after the account has been deleted. */
    guestId: uuid('guest_id').references(() => guests.id),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    seedHash: text('seed_hash'),
    /** Secret until the match has finished, like the server seed. */
    seed: text('seed'),
    /** When this player made the seed exchange fail. */
    seedFailedAt: time('seed_failed_at'),
  },
  (table) => [
    primaryKey({ columns: [table.matchId, table.slot] }),
    unique('match_players_once').on(table.matchId, table.guestId),
    index('match_players_guest').on(table.guestId),
    unique('match_players_user_once').on(table.matchId, table.userId),
    index('match_players_user').on(table.userId),
  ],
);

/** Everything that happened in a match. Replaying it rebuilds the game and the clocks. */
export const matchActions = pgTable(
  'match_actions',
  {
    matchId: text('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    seq: integer('seq').notNull(),
    /** The client's idempotency key, or null for an action of the server. */
    key: uuid('key'),
    /** Milliseconds since 1970. */
    at: bigint('at', { mode: 'number' }).notNull(),
    action: jsonb('action').$type<LoggedAction>().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.matchId, table.seq] }),
    unique('match_actions_key').on(table.matchId, table.key),
  ],
);

/** Matches against the computer, as the browsers in which they run have reported them. */
export const deviceGames = pgTable(
  'device_games',
  {
    id: text('id').primaryKey(),
    /** SHA-256 of the key that only the browser with the game has. */
    keyHash: text('key_hash').notNull(),
    /** Null for someone without an account, and after the account has been deleted. */
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    /** Whether someone without an account played. */
    guest: boolean('guest').notNull(),
    level: smallint('level').$type<ComputerLevel>().notNull(),
    format: jsonb('format').$type<MatchFormat>().notNull(),
    config: jsonb('config').$type<RuleConfig>().notNull(),
    rulesVersion: integer('rules_version').notNull(),
    actions: jsonb('actions').$type<PlayAction[]>().notNull(),
    startedAt: time('started_at').notNull(),
    updatedAt: time('updated_at').notNull().defaultNow(),
    /** Whether the match was played to its end. */
    finished: boolean('finished').notNull(),
    leftAt: time('left_at'),
    winner: smallint('winner').$type<0 | 1>(),
    scores: jsonb('scores').$type<[number, number]>().notNull(),
  },
  (table) => [
    index('device_games_started').on(table.startedAt),
    index('device_games_user').on(table.userId),
  ],
);

/** The current Glicko-2 rating of an account. A missing row means the starting values. */
export const ratings = pgTable(
  'ratings',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    category: text('category').$type<RatingCategory>().notNull(),
    value: doublePrecision('value').notNull(),
    deviation: doublePrecision('deviation').notNull(),
    volatility: doublePrecision('volatility').notNull(),
    matches: integer('matches').notNull(),
    updatedAt: time('updated_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.category] })],
);

/** What a rated match did to a rating. The key makes a second change impossible. */
export const ratingChanges = pgTable(
  'rating_changes',
  {
    matchId: text('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    slot: smallint('slot').$type<0 | 1>().notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    category: text('category').$type<RatingCategory>().notNull(),
    before: doublePrecision('before').notNull(),
    /** Whether the rating was provisional before the match. */
    provisional: boolean('provisional').notNull(),
    after: doublePrecision('after').notNull(),
    at: time('at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.matchId, table.slot] }),
    index('rating_changes_user').on(table.userId, table.category, table.at),
  ],
);

export const chatMessages = pgTable(
  'chat_messages',
  {
    /** Chosen by the client, so that a repetition is recognized. */
    id: uuid('id').primaryKey(),
    matchId: text('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    slot: smallint('slot').$type<0 | 1>().notNull(),
    /** Null for a guest. */
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    content: jsonb('content').$type<ChatContent>().notNull(),
    at: time('at').notNull(),
  },
  (table) => [
    index('chat_messages_match').on(table.matchId, table.at),
    index('chat_messages_user').on(table.userId),
  ],
);

const between = () => ({
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  targetId: uuid('target_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  at: time('at').notNull().defaultNow(),
});

export const follows = pgTable('follows', between(), (table) => [
  primaryKey({ columns: [table.userId, table.targetId] }),
  index('follows_target').on(table.targetId),
]);

export const blocks = pgTable('blocks', between(), (table) => [
  primaryKey({ columns: [table.userId, table.targetId] }),
  index('blocks_target').on(table.targetId),
]);

export const reports = pgTable(
  'reports',
  {
    id: uuid('id').primaryKey(),
    at: time('at').notNull().defaultNow(),
    reason: text('reason').$type<Report['reason']>().notNull(),
    text: text('text').notNull(),
    /** Null for a report by the server. */
    reporterId: uuid('reporter_id').references(() => users.id, { onDelete: 'set null' }),
    targetId: uuid('target_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    matchId: text('match_id').references(() => matches.id, { onDelete: 'set null' }),
    slot: smallint('slot').$type<0 | 1>(),
    /** The chat as it was when the report was made. */
    chat: jsonb('chat').$type<ChatMessage[]>().notNull(),
    signal: jsonb('signal').$type<Signal>(),
    closedAt: time('closed_at'),
  },
  (table) => [
    index('reports_open')
      .on(table.at)
      .where(sql`${table.closedAt} IS NULL`),
    index('reports_target').on(table.targetId),
    index('reports_reporter').on(table.reporterId),
  ],
);

/** One row with what administrators have changed. See `Settings`. */
export const siteSettings = pgTable('site_settings', {
  id: smallint('id').primaryKey(),
  value: jsonb('value').$type<Partial<SiteSettings>>().notNull(),
});

/** What moderators and administrators did. Rows are only ever added. */
export const auditLog = pgTable(
  'audit_log',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    at: time('at').notNull().defaultNow(),
    /** Null for the person who runs the server. */
    moderatorId: uuid('moderator_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').$type<AuditAction>().notNull(),
    targetId: uuid('target_id').references(() => users.id, { onDelete: 'set null' }),
    until: time('until'),
    note: text('note').notNull().default(''),
  },
  (table) => [index('audit_log_target').on(table.targetId)],
);

/** How closely a player's choices in a rated match follow the engine. */
export const matchSignals = pgTable(
  'match_signals',
  {
    matchId: text('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    at: time('at').notNull().defaultNow(),
    decisions: integer('decisions').notNull(),
    agreed: integer('agreed').notNull(),
    /** The sum of the points given away. */
    loss: doublePrecision('loss').notNull(),
    turns: integer('turns').notNull(),
    /** Sums over the turns, for their average and variation. */
    seconds: doublePrecision('seconds').notNull(),
    squaredSeconds: doublePrecision('squared_seconds').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.matchId, table.userId] }),
    index('match_signals_user').on(table.userId, table.at),
  ],
);

/** Addresses of suspended accounts that were deleted, as hashes, until the suspension ends. */
export const suspendedEmails = pgTable('suspended_emails', {
  emailHash: text('email_hash').primaryKey(),
  until: time('until').notNull(),
});

/** The browsers that show notifications for an account. */
export const pushSubscriptions = pgTable(
  'push_subscriptions',
  {
    endpoint: text('endpoint').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** With these, only this browser can read a notification. */
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    locale: text('locale').$type<Locale>().notNull(),
    createdAt: time('created_at').notNull().defaultNow(),
  },
  (table) => [index('push_subscriptions_user').on(table.userId)],
);

/** A single row saying when the server last ran, to stop the clocks while it is down. */
export const serverState = pgTable('server_state', {
  id: smallint('id').primaryKey(),
  aliveAt: bigint('alive_at', { mode: 'number' }).notNull(),
});
