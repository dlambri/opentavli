import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  applyTurn,
  decode,
  encode,
  formatTurn,
  legalTurns,
  parseTurn,
  validateState,
  VARIANTS,
  type Dice,
} from '../src/index.ts';
import { seededRandom } from './helpers.ts';
import { playedPosition, scatteredPosition } from './random-positions.ts';

const die = fc.integer({ min: 1, max: 6 });
const dice: fc.Arbitrary<Dice> = fc.tuple(die, die);
const positions = (variant: (typeof VARIANTS)[number]) =>
  fc
    .tuple(fc.integer(), fc.boolean())
    .map(([seed, played]) =>
      (played ? playedPosition : scatteredPosition)(variant, seededRandom(seed)),
    );

describe.each(VARIANTS)('%s properties', (variant) => {
  it(
    'conserves checkers and legal occupancy, and round-trips every turn',
    { timeout: 120_000 },
    async () => {
      await fc.assert(
        fc.property(positions(variant), dice, (state, roll) => {
          const before = JSON.stringify(state);
          expect(decode(encode(state))).toEqual(state);
          const turns = legalTurns(state, roll);
          expect(turns.length).toBeGreaterThan(0);
          for (const turn of turns) {
            expect(parseTurn(formatTurn(state, turn))).toEqual(turn);
            const next = applyTurn(state, roll, turn);
            validateState(next);
            expect(decode(encode(next))).toEqual(next);
          }
          expect(JSON.stringify(state)).toBe(before);
        }),
        { numRuns: 150 },
      );
    },
  );
});
