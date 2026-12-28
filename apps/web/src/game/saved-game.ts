import { LEVELS, type Level } from '@opentavli/engine';
import {
  matchFormatSchema,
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

const savedGameSchema = z.object({
  rulesVersion: z.literal(RULES_VERSION),
  format: matchFormatSchema,
  config: ruleConfigSchema,
  actions: z.array(playActionSchema),
  partial: stepsSchema,
  bot: z.literal(LEVELS).optional(),
});

export interface GameInProgress {
  game: MatchPlay;
  /** The unconfirmed steps of the current turn. */
  partial: Turn;
  /** The level of the computer, which plays Black, or nothing for two people. */
  bot?: Level | undefined;
}

export function serializeGame({ game, partial, bot }: GameInProgress): string {
  const { format, config, actions } = game;
  return JSON.stringify({ rulesVersion: RULES_VERSION, format, config, actions, partial, bot });
}

/** Rebuilds a match by replaying it. Returns null for anything damaged or outdated. */
export function restoreGame(text: string | null): GameInProgress | null {
  if (text === null) return null;
  try {
    const saved = savedGameSchema.parse(JSON.parse(text));
    const game = saved.actions.reduce(applyAction, createPlay(saved.format, saved.config));
    const { bot } = saved;
    if (!game.dice) return { game, partial: [], bot };
    previewTurn(game.state, game.dice, saved.partial);
    return { game, partial: saved.partial, bot };
  } catch {
    return null;
  }
}
