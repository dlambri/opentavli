import { DEFAULT_CONFIG, type PlayAction, type RuleConfig } from '@opentavli/rules';
import { z } from 'zod';
import { CLOCK_PRESETS, EXTRA_MINUTES } from './clock.ts';
import { opponentSchema, ratingChangeSchema } from './ratings.ts';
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
const moment = z.iso.datetime();
const pair = <T extends z.ZodType>(item: T) => z.tuple([item, item]);

export const matchIdSchema = z.string().regex(/^[0-9A-Za-z]{12}$/);

// HTTP

export const createMatchSchema = z.object({
  format: matchFormatSchema,
  config: ruleConfigSchema,
  clock: z.enum(CLOCK_PRESETS),
  /** Rated matches need an account on both sides and the standard rules. */
  rated: z.boolean(),
  /** Whether everyone can see the invitation, or only those who get the link. */
  lobby: z.boolean(),
  /** The name of an account. Only this player can then join. */
  invite: z.string().max(20).optional(),
});
export type CreateMatch = z.infer<typeof createMatchSchema>;

export const isStandardRules = (config: RuleConfig): boolean =>
  (Object.keys(DEFAULT_CONFIG) as (keyof RuleConfig)[]).every(
    (key) => config[key] === DEFAULT_CONFIG[key],
  );

/** Quick pairing always plays by the standard rules. */
export const pairingSchema = createMatchSchema.pick({ format: true, clock: true, rated: true });
export type Pairing = z.infer<typeof pairingSchema>;

/**
 * waiting: for a second player. committing: for the hashes of the players' seeds. revealing: for
 * the seeds. paused: both players agreed to continue later. cancelled: the match never started, or
 * nobody continued it for a long time.
 */
export const matchStatusSchema = z.enum([
  'waiting',
  'committing',
  'revealing',
  'playing',
  'paused',
  'finished',
  'cancelled',
]);
export type MatchStatus = z.infer<typeof matchStatusSchema>;

export const matchInfoSchema = createMatchSchema.omit({ invite: true }).extend({
  id: matchIdSchema,
  status: matchStatusSchema,
  clockSettings: z.object({
    bankMs: milliseconds.nullable(),
    delayMs: milliseconds,
    pauseMs: milliseconds,
  }),
  /** The slot of the person asking, or null for someone who is not playing. */
  slot: playerSchema.nullable(),
  /** By slot. The second is null while nobody has joined. */
  players: pair(opponentSchema.nullable()),
  /** The tournament that the match belongs to. */
  tournamentId: matchIdSchema.nullable(),
  /** The account that is meant to join, while the match waits for it. The host still sees it later. */
  invited: z.string().nullable(),
});
export type MatchInfo = z.infer<typeof matchInfoSchema>;

/** An invitation in the lobby whose host is waiting. */
export const openMatchSchema = z.object({
  id: matchIdSchema,
  format: matchFormatSchema,
  clock: z.enum(CLOCK_PRESETS),
  rated: z.boolean(),
  /** Whether the standard rules apply. */
  standardRules: z.boolean(),
  host: opponentSchema,
  /** Whether the person asking is the host. */
  own: z.boolean(),
});
export type OpenMatch = z.infer<typeof openMatchSchema>;
export const lobbySchema = z.object({ matches: z.array(openMatchSchema) });

/** An invitation for the person asking. */
export const invitationSchema = z.object({
  id: matchIdSchema,
  at: moment,
  format: matchFormatSchema,
  clock: z.enum(CLOCK_PRESETS),
  rated: z.boolean(),
  host: opponentSchema,
  /** The match can only begin while the host is there. */
  hostOnline: z.boolean(),
});
export type Invitation = z.infer<typeof invitationSchema>;

/** A match that the person asking plays and that has not ended. */
export const currentMatchSchema = z.object({
  id: matchIdSchema,
  format: matchFormatSchema,
  clock: z.enum(CLOCK_PRESETS),
  rated: z.boolean(),
  opponent: opponentSchema,
  opponentOnline: z.boolean(),
  paused: z.boolean(),
  yourTurn: z.boolean(),
  /** The person's own points, then the opponent's. */
  score: z.tuple([z.int(), z.int()]),
  /** When a paused match, or one without a time limit, will be removed. */
  keptUntil: moment.nullable(),
});
export type CurrentMatch = z.infer<typeof currentMatchSchema>;

/** An invitation by name from the person asking that nobody has answered. */
export const sentInvitationSchema = invitationSchema
  .pick({ id: true, format: true, clock: true, rated: true })
  .extend({
    /** The invited player. */
    name: z.string(),
    /** The invited player wanted to start a short time ago, but the host was not there. */
    ready: z.boolean(),
  });
export type SentInvitation = z.infer<typeof sentInvitationSchema>;

export const ownMatchesSchema = z.object({
  invitations: z.array(invitationSchema),
  sent: z.array(sentInvitationSchema),
  matches: z.array(currentMatchSchema),
});
export type OwnMatches = z.infer<typeof ownMatchesSchema>;

export const errorCodeSchema = z.enum([
  'invalid',
  'notFound',
  'full',
  'closed',
  'notAllowed',
  'tooMany',
  'unavailable',
  /** This needs an account. */
  'signIn',
  'wrongLogin',
  /** The password is right, but the email address has not been confirmed. */
  'confirmEmail',
  'nameTaken',
  /** A link from an email that is too old, used or incomplete. */
  'badLink',
  'noPlayer',
  /** An account cannot be deleted in the middle of a match. */
  'inMatch',
  /** A moderator has suspended the account. */
  'suspended',
  /** Everyone can plan one tournament at a time. */
  'hasTournament',
  /** The host of an invitation is not there now, so the match cannot begin. */
  'hostAway',
  /** An administrator has switched this off for everyone. */
  'off',
  /** The password is right, but an administrator has disabled the account. */
  'disabled',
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

/** Everything that happened in a finished match, for replaying it. */
export const matchRecordSchema = z.object({ actions: z.array(playActionSchema) });
export type MatchRecord = z.infer<typeof matchRecordSchema>;

// Chat between the two players

export const CHAT_PHRASES = [
  'hello',
  'goodLuck',
  'wellPlayed',
  'niceRoll',
  'thanks',
  'oneMoment',
  'sorry',
  'goodGame',
  'goodbye',
] as const;
export const MAX_CHAT_LENGTH = 200;

/** Removes what could disturb other text: line breaks, control characters and direction marks. */
export const cleanText = (text: string): string =>
  text
    .replace(/[\p{Cc}\p{Zl}\p{Zp}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** A phrase that everyone sees in their own language, or free text, which needs an account. */
export const chatContentSchema = z.union([
  z.object({ phrase: z.enum(CHAT_PHRASES) }),
  z.object({
    text: z
      .string()
      .max(4 * MAX_CHAT_LENGTH)
      .transform(cleanText)
      .pipe(z.string().min(1).max(MAX_CHAT_LENGTH)),
  }),
]);
export type ChatContent = z.infer<typeof chatContentSchema>;

export const chatMessageSchema = z.object({
  id: z.uuid(),
  slot: playerSchema,
  at: moment,
  content: chatContentSchema,
});
export type ChatMessage = z.infer<typeof chatMessageSchema>;

/** off: one of the two blocks the other. closed: the match ended a while ago. */
export const chatRefusalSchema = z.enum(['signIn', 'muted', 'tooFast', 'off', 'textOff', 'closed']);
export type ChatRefusal = z.infer<typeof chatRefusalSchema>;

// Watching

/** A match that is being played and that everyone may find. */
export const liveMatchSchema = z.object({
  id: matchIdSchema,
  format: matchFormatSchema,
  clock: z.enum(CLOCK_PRESETS),
  rated: z.boolean(),
  players: pair(opponentSchema),
});
export type LiveMatchInfo = z.infer<typeof liveMatchSchema>;
export const liveMatchesSchema = z.object({ matches: z.array(liveMatchSchema) });

// Agreements between the two players that change the time, not the game

export const proposalTermsSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('time'), minutes: z.literal(EXTRA_MINUTES) }),
  z.object({ type: z.literal('pause') }),
  /** Only in a paused match, and only while the player who asks is there. */
  z.object({ type: z.literal('continue') }),
]);
export type ProposalTerms = z.infer<typeof proposalTermsSchema>;

export const proposalSchema = z.object({
  id: z.int(),
  by: playerSchema,
  terms: proposalTermsSchema,
});
export type Proposal = z.infer<typeof proposalSchema>;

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
  /** The id is chosen by the client. Sending it again never repeats the message. */
  z.object({ type: z.literal('chat'), id: z.uuid(), content: chatContentSchema }),
  z.object({ type: z.literal('propose'), terms: proposalTermsSchema }),
  /** The id says which proposal is meant, in case it has just changed. */
  z.object({ type: z.literal('answerProposal'), id: z.int(), accept: z.boolean() }),
  z.object({ type: z.literal('withdrawProposal'), id: z.int() }),
]);
export type ClientMessage = z.infer<typeof clientMessageSchema>;

// WebSocket, server to client

/** What moves the clock, not the game. */
export const clockActionSchema = z.discriminatedUnion('type', [
  /** The server was down for a while. */
  z.object({ type: z.literal('resume'), pausedMs: milliseconds }),
  /** Both players got more time. */
  z.object({ type: z.literal('addTime'), ms: milliseconds }),
  z.object({ type: z.literal('pause') }),
  z.object({ type: z.literal('continue') }),
]);
export type ClockAction = z.infer<typeof clockActionSchema>;

export const loggedActionSchema = z.union([playActionSchema, clockActionSchema]);
export type LoggedAction = z.infer<typeof loggedActionSchema>;

const CLOCK_ACTIONS: ReadonlySet<string> = new Set(
  clockActionSchema.options.map(({ shape }) => shape.type.value),
);
export const isPlayAction = (action: LoggedAction): action is PlayAction =>
  !CLOCK_ACTIONS.has(action.type);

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
  time: clockViewSchema,
  online: pair(z.boolean()),
  /** Present once the match has finished. */
  transcript: transcriptSchema.nullable(),
  /** By slot, once a rated match has finished. */
  ratingChanges: pair(ratingChangeSchema).nullable(),
  /** A new match between the same players, if one has been offered. */
  rematch: z.object({ id: matchIdSchema, by: playerSchema }).nullable(),
  /** What one player has proposed to the other. Null for people who only watch. */
  proposal: proposalSchema.nullable(),
  /** Empty for people who only watch. */
  chat: z.array(chatMessageSchema),
  watchers: z.int(),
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
    time: clockViewSchema,
  }),
  z.object({ type: z.literal('accepted'), key: z.uuid() }),
  z.object({ type: z.literal('rejected'), key: z.uuid(), reason: rejectionSchema }),
  z.object({ type: z.literal('presence'), online: pair(z.boolean()), watchers: z.int() }),
  z.object({ type: z.literal('chat'), message: chatMessageSchema }),
  z.object({
    type: z.literal('proposal'),
    proposal: proposalSchema.nullable(),
    /** Who just said no, if someone did. */
    declinedBy: playerSchema.nullable(),
  }),
  z.object({ type: z.literal('chatRefused'), id: z.uuid(), reason: chatRefusalSchema }),
  z.object({
    type: z.literal('rematch'),
    rematch: z.object({ id: matchIdSchema, by: playerSchema }),
  }),
  z.object({ type: z.literal('heartbeat') }),
]);
export type ServerMessage = z.infer<typeof serverMessageSchema>;

/** The server sends something at least this often. A longer silence means a dead connection. */
export const HEARTBEAT_MS = 10_000;
