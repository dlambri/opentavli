import { RULES_VERSION } from '@opentavli/rules';
import { z } from 'zod';
import { CLOCK_PRESETS } from './clock.ts';
import { matchIdSchema } from './online.ts';
import { opponentSchema } from './ratings.ts';
import {
  matchFormatSchema,
  playActionSchema,
  playerSchema,
  ruleConfigSchema,
} from './rules-schemas.ts';

// Games against the computer. They run in the browser, which reports them to the server.

/** The levels of the computer, as in the engine. */
export const computerLevelSchema = z.literal([1, 2, 3, 4, 5]);
export type ComputerLevel = z.infer<typeof computerLevelSchema>;

/** What fits into one request. */
export const MAX_REPORTED_ACTIONS = 60;
/** More than any real match has. */
export const MAX_GAME_ACTIONS = 5000;

export const reportGameSchema = z.object({
  /** Known only to the browser with the game, so that nobody else can add to it. */
  key: z.uuid(),
  rulesVersion: z.literal(RULES_VERSION),
  format: matchFormatSchema,
  config: ruleConfigSchema,
  level: computerLevelSchema,
  /** How long ago the game began, in milliseconds. The clock of the browser may be wrong. */
  age: z.number().min(0),
  /** How many actions the server should have already. */
  from: z.int().min(0),
  actions: z.array(playActionSchema).max(MAX_REPORTED_ACTIONS),
  /** The player went away and will not come back to it. */
  left: z.boolean(),
});
export type ReportGame = z.infer<typeof reportGameSchema>;
/** How many actions the server has now. */
export const reportedGameSchema = z.object({ count: z.int() });

// The list for administrators

export const GAMES_PER_PAGE = 25;

/**
 * unfinished: the player left, or nothing has happened for a while. Such a game against the
 * computer can go on later.
 */
export const gameStatusSchema = z.enum(['playing', 'paused', 'finished', 'unfinished']);
export type GameStatus = z.infer<typeof gameStatusSchema>;

export const adminGamesQuerySchema = z.object({
  /** Only those that are being played now. */
  live: z.stringbool().default(false),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
});

export const adminGameSchema = z.object({
  id: matchIdSchema,
  startedAt: z.iso.datetime(),
  format: matchFormatSchema,
  status: gameStatusSchema,
  /** The final score, or the current one. Null if it is not known. */
  score: z.tuple([z.int(), z.int()]).nullable(),
  /** Null for a draw, and while nobody has won. */
  winner: playerSchema.nullable(),
  /** The second player, who can be the computer. */
  players: z.tuple([
    opponentSchema,
    z.union([opponentSchema, z.object({ level: computerLevelSchema })]),
  ]),
  /** Null for games against the computer. */
  online: z.object({ clock: z.enum(CLOCK_PRESETS), rated: z.boolean() }).nullable(),
});
export type AdminGame = z.infer<typeof adminGameSchema>;
export const adminGamesSchema = z.object({ total: z.int(), games: z.array(adminGameSchema) });
export type AdminGames = z.infer<typeof adminGamesSchema>;

/** One game against the computer, to watch or replay it. */
export const deviceGameSchema = z.object({
  startedAt: z.iso.datetime(),
  status: gameStatusSchema,
  player: opponentSchema,
  level: computerLevelSchema,
  format: matchFormatSchema,
  config: ruleConfigSchema,
  actions: z.array(playActionSchema),
});
export type DeviceGame = z.infer<typeof deviceGameSchema>;
