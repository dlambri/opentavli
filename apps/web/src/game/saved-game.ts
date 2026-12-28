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
});

export interface GameInProgress {
  game: MatchPlay;
  /** The unconfirmed steps of the current turn. */
  partial: Turn;
}

export function serializeGame({ game, partial }: GameInProgress): string {
  const { format, config, actions } = game;
  return JSON.stringify({ rulesVersion: RULES_VERSION, format, config, actions, partial });
}

/** Rebuilds a match by replaying it. Returns null for anything damaged or outdated. */
export function restoreGame(text: string | null): GameInProgress | null {
  if (text === null) return null;
  try {
    const saved = savedGameSchema.parse(JSON.parse(text));
    const game = saved.actions.reduce(applyAction, createPlay(saved.format, saved.config));
    if (!game.dice) return { game, partial: [] };
    previewTurn(game.state, game.dice, saved.partial);
    return { game, partial: saved.partial };
  } catch {
    return null;
  }
}
