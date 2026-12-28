import type { ClockPreset, ClockSettings, LoggedAction, MatchStatus } from '@opentavli/protocol';
import type { MatchFormat, RuleConfig } from '@opentavli/rules';
import {
  bigint,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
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

export const matches = pgTable(
  'matches',
  {
    id: text('id').primaryKey(),
    status: text('status').$type<MatchStatus>().notNull(),
    format: jsonb('format').$type<MatchFormat>().notNull(),
    config: jsonb('config').$type<RuleConfig>().notNull(),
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
    guestId: uuid('guest_id')
      .notNull()
      .references(() => guests.id),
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

/** A single row saying when the server last ran, to stop the clocks while it is down. */
export const serverState = pgTable('server_state', {
  id: smallint('id').primaryKey(),
  aliveAt: bigint('alive_at', { mode: 'number' }).notNull(),
});
