import { VARIANTS } from '@opentavli/rules';
import { describe, expect, it } from 'vitest';
import { EVALUATORS } from '../src/index.ts';
import { NETWORKS } from '../src/load.ts';
import { duel } from '../tools/duel.ts';
import { bot } from './strength.ts';

describe.each(VARIANTS)('the levels in %s', { timeout: 300_000 }, (variant) => {
  it.runIf(NETWORKS[variant])('the network beats the heuristics', () => {
    const { points, error } = duel(variant, bot(4), bot(4, EVALUATORS), 250, 1);
    expect(points).toBeGreaterThan(3 * error);
  });

  it.each([
    [2, 1],
    [3, 2],
    [4, 3],
  ] as const)('level %i is clearly stronger than level %i', (stronger, weaker) => {
    const { points, error } = duel(variant, bot(stronger), bot(weaker), 150, 1);
    expect(points).toBeGreaterThan(2 * error);
  });
});
