import { expect } from 'vitest';
import {
  applyTurn,
  encode,
  legalNextSteps,
  legalOutcomes,
  legalTurns,
  type Variant,
} from '../src/index.ts';
import { boardKey, bruteForceTurns } from './brute-force.ts';
import { pick, rollDice, seededRandom } from './helpers.ts';
import { playedPosition, scatteredPosition, stackedPosition } from './random-positions.ts';

const unique = (texts: string[]): string[] => [...new Set(texts)].sort();

/** Compares legal turns, partial turns and results with the brute-force generator. */
export function compareWithBruteForce(variant: Variant, positions: number, seed: number): void {
  const random = seededRandom(seed);
  for (let i = 0; i < positions; i++) {
    const state =
      variant === 'fevga' && i % 5 === 0
        ? stackedPosition(random)
        : (i % 2 === 0 ? playedPosition : scatteredPosition)(variant, random);
    const dice = rollDice(random);
    const context = `${encode(state)} with ${dice.join('')}`;
    const expected = bruteForceTurns(state, dice);

    const turns = legalTurns(state, dice);
    expect(legalOutcomes(state, dice)).toEqual(
      turns.map((steps) => ({ steps, state: applyTurn(state, dice, steps) })),
    );
    const reached = turns.map((turn) => boardKey(applyTurn(state, dice, turn)));
    // No de-duplication on the left: each position must be reached by exactly one turn.
    expect(reached.toSorted(), context).toEqual(unique(expected.map((turn) => turn.key)));

    // Walk one random brute-force turn. At each point the same next steps must be on offer.
    const chosen = pick(random, expected);
    for (let played = 0; played <= chosen.steps.length; played++) {
      const partial = chosen.steps.slice(0, played);
      const prefix = JSON.stringify(partial).slice(0, -1);
      const next = expected
        .filter((t) => t.steps.length > played && JSON.stringify(t.steps).startsWith(prefix))
        .map((t) => JSON.stringify(t.steps[played]));
      expect(
        legalNextSteps(state, dice, partial)
          .map((step) => JSON.stringify(step))
          .sort(),
        `${context} after ${JSON.stringify(partial)}`,
      ).toEqual(unique(next));
    }
    expect(boardKey(applyTurn(state, dice, chosen.steps)), context).toBe(chosen.key);
  }
}
