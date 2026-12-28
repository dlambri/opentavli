import { VARIANTS } from '@opentavli/rules';
import { describe, expect, it } from 'vitest';
import { duel } from '../tools/duel.ts';
import { bot } from './strength.ts';

describe.each(VARIANTS)('the levels in %s', { timeout: 300_000 }, (variant) => {
  it.each([
    [2, 1],
    [3, 2],
    [4, 3],
  ] as const)('level %i is clearly stronger than level %i', (stronger, weaker) => {
    const { points, error } = duel(variant, bot(stronger), bot(weaker), 150, 1);
    expect(points).toBeGreaterThan(2 * error);
  });
});
