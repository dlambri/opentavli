import { VARIANTS, type Variant } from '@opentavli/rules';
import { expect } from 'vitest';
import { chooseTurn, Engine, EVALUATORS, loadEvaluator, type Level } from '../src/index.ts';
import { duel, randomBot, type Bot } from '../tools/duel.ts';

/** What people play against: the networks, where there are any. */
const shipped = Object.fromEntries(
  await Promise.all(
    VARIANTS.map(async (variant) => [variant, await loadEvaluator(variant)] as const),
  ),
);

export function bot(level: Level, evaluators: Partial<typeof EVALUATORS> = shipped): Bot {
  const engine = new Engine(evaluators);
  return (state, dice, random) => chooseTurn(engine, state, dice, level, random);
}

/**
 * One of four parts of the required 1,000 games per variant, so that they run in parallel. Every
 * part must reach 95%, and so must all of them together.
 */
export function beatRandomPlayer(variant: Variant, part: 1 | 2 | 3 | 4): void {
  const { games, wins } = duel(variant, bot(5), randomBot, 125, part * 1000);
  expect(games).toBe(250);
  expect(wins / games).toBeGreaterThanOrEqual(0.95);
}
