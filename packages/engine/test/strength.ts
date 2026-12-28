import type { Variant } from '@opentavli/rules';
import { expect } from 'vitest';
import { chooseTurn, Engine, type Level } from '../src/index.ts';
import { duel, randomBot, type Bot } from '../tools/duel.ts';

export function bot(level: Level): Bot {
  const engine = new Engine();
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
