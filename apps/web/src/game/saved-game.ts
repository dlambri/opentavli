import { previewTurn, RULES_VERSION, type Turn } from '@opentavli/rules';
import { z } from 'zod';
import { applyAction, createLocalGame, type LocalGame } from './local-game.ts';

const die = z.int().min(1).max(6);
const dice = z.tuple([die, die]);
const steps = z
  .array(z.object({ from: z.int().min(1).max(25), to: z.int().min(0).max(24), die }))
  .max(4);
const variant = z.enum(['portes', 'plakoto', 'fevga']);
const target = z.union([z.literal(3), z.literal(5), z.literal(7)]);

const savedGameSchema = z.object({
  rulesVersion: z.literal(RULES_VERSION),
  format: z.discriminatedUnion('type', [
    z.object({ type: z.literal('tavli'), target }),
    z.object({ type: z.literal('variant'), variant, target }),
    z.object({ type: z.literal('game'), variant }),
  ]),
  config: z.object({
    allowHitAndRunInHome: z.boolean(),
    allowBearOffWhilePinnedInHome: z.boolean(),
    afterDraw: z.enum(['replay', 'advance']),
    forbidStartQuadrantPrime: z.boolean(),
    forbidPrimeBeforeFullStack: z.boolean(),
  }),
  actions: z.array(
    z.discriminatedUnion('type', [
      z.object({ type: z.literal('opening'), dice }),
      z.object({ type: z.literal('roll'), dice }),
      z.object({ type: z.literal('turn'), steps }),
      z.object({ type: z.literal('next') }),
    ]),
  ),
  partial: steps,
});

export interface GameInProgress {
  game: LocalGame;
  /** The unconfirmed steps of the current turn. */
  partial: Turn;
}

export function serializeGame({ game, partial }: GameInProgress): string {
  const { format, config, actions } = game;
  const saved: z.input<typeof savedGameSchema> = {
    rulesVersion: RULES_VERSION,
    format,
    config,
    actions: actions.map((action) => {
      if (action.type === 'next') return action;
      if (action.type === 'turn') return { type: 'turn', steps: [...action.steps] };
      return { type: action.type, dice: [...action.dice] };
    }),
    partial: [...partial],
  };
  return JSON.stringify(saved);
}

/** Rebuilds a match by replaying it. Returns null for anything damaged or outdated. */
export function restoreGame(text: string | null): GameInProgress | null {
  if (text === null) return null;
  try {
    const saved = savedGameSchema.parse(JSON.parse(text));
    const game = saved.actions.reduce(applyAction, createLocalGame(saved.format, saved.config));
    if (!game.dice) return { game, partial: [] };
    previewTurn(game.state, game.dice, saved.partial);
    return { game, partial: saved.partial };
  } catch {
    return null;
  }
}
