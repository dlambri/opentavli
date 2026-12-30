import { LEVELS, type Level } from '@opentavli/engine';
import {
  matchFormatSchema,
  matchIdSchema,
  playActionSchema,
  ruleConfigSchema,
  stepsSchema,
} from '@opentavli/protocol';
import {
  applyAction,
  createPlay,
  previewTurn,
  RULES_VERSION,
  type MatchPlay,
  type Turn,
} from '@opentavli/rules';
import { z } from 'zod';

/** Under which name the server knows a match against the computer. */
const reportSchema = z.object({ id: matchIdSchema, key: z.uuid(), startedAt: z.number() });
export type ReportId = z.infer<typeof reportSchema>;

const savedGameSchema = z.object({
  rulesVersion: z.literal(RULES_VERSION),
  format: matchFormatSchema,
  config: ruleConfigSchema,
  actions: z.array(playActionSchema),
  partial: stepsSchema,
  bot: z.literal(LEVELS).optional(),
  report: reportSchema.optional(),
});

export interface GameInProgress {
  game: MatchPlay;
  /** The unconfirmed steps of the current turn. */
  partial: Turn;
  /** The level of the computer, which plays Black, or nothing for two people. */
  bot?: Level | undefined;
  /** Missing for two people, and for matches from before the server got them. */
  report?: ReportId | undefined;
}

export function serializeGame({ game, partial, bot, report }: GameInProgress): string {
  const { format, config, actions } = game;
  return JSON.stringify({
    rulesVersion: RULES_VERSION,
    ...{ format, config, actions, partial, bot, report },
  });
}

/** Rebuilds a match by replaying it. Returns null for anything damaged or outdated. */
export function restoreGame(text: string | null): GameInProgress | null {
  if (text === null) return null;
  try {
    const saved = savedGameSchema.parse(JSON.parse(text));
    const game = saved.actions.reduce(applyAction, createPlay(saved.format, saved.config));
    const { bot, report } = saved;
    if (!game.dice) return { game, partial: [], bot, report };
    previewTurn(game.state, game.dice, saved.partial);
    return { game, partial: saved.partial, bot, report };
  } catch {
    return null;
  }
}
