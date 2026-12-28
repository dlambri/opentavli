import { z } from 'zod';
import { CLOCK_PRESETS } from './clock.ts';
import {
  diceSchema,
  matchFormatSchema,
  playActionSchema,
  playerSchema,
  resignPointsSchema,
  ruleConfigSchema,
  stepsSchema,
} from './rules-schemas.ts';

const hex32 = z.string().regex(/^[0-9a-f]{64}$/);
const milliseconds = z.number();
const pair = <T extends z.ZodType>(item: T) => z.tuple([item, item]);

export const matchIdSchema = z.string().regex(/^[0-9A-Za-z]{12}$/);

// HTTP

export const createMatchSchema = z.object({
  format: matchFormatSchema,
  config: ruleConfigSchema,
  clock: z.enum(CLOCK_PRESETS),
});
export type CreateMatch = z.infer<typeof createMatchSchema>;

/**
 * waiting: for a second player. committing: for the hashes of the players' seeds. revealing: for
 * the seeds. cancelled: the match never started.
 */
export const matchStatusSchema = z.enum([
  'waiting',
  'committing',
  'revealing',
  'playing',
  'finished',
  'cancelled',
]);
export type MatchStatus = z.infer<typeof matchStatusSchema>;

export const matchInfoSchema = createMatchSchema.extend({
  id: matchIdSchema,
  status: matchStatusSchema,
  clockSettings: z.object({
    bankMs: milliseconds,
    delayMs: milliseconds,
    pauseMs: milliseconds,
  }),
  /** The slot of the person asking, or null for someone who is not playing. */
  slot: playerSchema.nullable(),
});
export type MatchInfo = z.infer<typeof matchInfoSchema>;

export const errorCodeSchema = z.enum([
  'invalid',
  'notFound',
  'full',
  'closed',
  'notAllowed',
  'tooMany',
  'unavailable',
]);
export type ErrorCode = z.infer<typeof errorCodeSchema>;
export const errorSchema = z.object({ error: errorCodeSchema });

/** Published only after a match has finished. */
export const transcriptSchema = z.object({
  protocolVersion: z.int(),
  matchId: matchIdSchema,
  serverSeed: hex32,
  serverHash: hex32,
  clientSeeds: pair(hex32),
  clientHashes: pair(hex32),
  rolls: z.array(
    z.object({
      gameNumber: z.int(),
      rollIndex: z.int(),
      type: z.enum(['opening', 'turn']),
      dice: diceSchema,
    }),
  ),
});
export type Transcript = z.infer<typeof transcriptSchema>;

// WebSocket, client to server

export const clientActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('roll') }),
  z.object({ type: z.literal('turn'), steps: stepsSchema }),
  z.object({ type: z.literal('resign'), points: resignPointsSchema }),
  z.object({ type: z.literal('answerResign'), accept: z.boolean() }),
  z.object({ type: z.literal('withdrawResign') }),
  z.object({ type: z.literal('resignMatch') }),
]);
export type ClientAction = z.infer<typeof clientActionSchema>;

export const clientMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('commit'), hash: hex32 }),
  z.object({ type: z.literal('reveal'), seed: hex32 }),
  z.object({
    type: z.literal('act'),
    /** Chosen by the client. Sending the same key again never repeats the action. */
    key: z.uuid(),
    /** How many actions the client has seen. The server rejects an outdated number. */
    seq: z.int().min(0),
    action: clientActionSchema,
  }),
]);
export type ClientMessage = z.infer<typeof clientMessageSchema>;

// WebSocket, server to client

/** `resume` marks a server restart. It moves the clock, not the game. */
export const loggedActionSchema = z.union([
  playActionSchema,
  z.object({ type: z.literal('resume'), pausedMs: milliseconds }),
]);
export type LoggedAction = z.infer<typeof loggedActionSchema>;

export const clockViewSchema = z.object({
  banks: pair(milliseconds),
  running: playerSchema.nullable(),
  /** Time since the current turn began. Negative during the pause before a game. */
  elapsedMs: milliseconds,
});
export type ClockView = z.infer<typeof clockViewSchema>;

export const matchViewSchema = matchInfoSchema.extend({
  serverHash: hex32.nullable(),
  /** The players' hashes, both null until both are recorded. */
  clientHashes: pair(hex32.nullable()),
  /** Which players have already sent what the current step of the seed exchange needs. */
  ready: pair(z.boolean()),
  actions: z.array(loggedActionSchema),
  clock: clockViewSchema,
  online: pair(z.boolean()),
  /** Present once the match has finished. */
  transcript: transcriptSchema.nullable(),
  /** A new match between the same players, if one has been offered. */
  rematch: z.object({ id: matchIdSchema, by: playerSchema }).nullable(),
});
export type MatchView = z.infer<typeof matchViewSchema>;

export const rejectionSchema = z.enum(['stale', 'illegal', 'notYourTurn', 'notPlaying', 'failed']);
export type Rejection = z.infer<typeof rejectionSchema>;

export const serverMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('snapshot'), match: matchViewSchema }),
  /** New actions. `seq` is the number of actions before them. */
  z.object({
    type: z.literal('actions'),
    seq: z.int(),
    actions: z.array(loggedActionSchema),
    clock: clockViewSchema,
  }),
  z.object({ type: z.literal('accepted'), key: z.uuid() }),
  z.object({ type: z.literal('rejected'), key: z.uuid(), reason: rejectionSchema }),
  z.object({ type: z.literal('presence'), online: pair(z.boolean()) }),
  z.object({
    type: z.literal('rematch'),
    rematch: z.object({ id: matchIdSchema, by: playerSchema }),
  }),
  z.object({ type: z.literal('heartbeat') }),
]);
export type ServerMessage = z.infer<typeof serverMessageSchema>;

/** The server sends something at least this often. A longer silence means a dead connection. */
export const HEARTBEAT_MS = 10_000;
