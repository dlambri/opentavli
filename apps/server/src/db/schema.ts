import type {
  ClockPreset,
  ClockSettings,
  LoggedAction,
  MatchStatus,
  RatingCategory,
} from '@opentavli/protocol';
import type { MatchFormat, RuleConfig } from '@opentavli/rules';
import { sql } from 'drizzle-orm';
import {
  bigint,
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
    createdAt: time('created_at').notNull().defaultNow(),
    startedAt: time('started_at'),
    endedAt: time('ended_at'),
    /** How a finished match ended. No winner means a draw. */
    winner: smallint('winner').$type<0 | 1>(),
    scores: jsonb('scores').$type<[number, number]>(),
    endedBy: text('ended_by').$type<'play' | 'resignation' | 'timeout'>(),
  },
  (table) => [index('matches_status').on(table.status)],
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

/** A single row saying when the server last ran, to stop the clocks while it is down. */
export const serverState = pgTable('server_state', {
  id: smallint('id').primaryKey(),
  aliveAt: bigint('alive_at', { mode: 'number' }).notNull(),
});
