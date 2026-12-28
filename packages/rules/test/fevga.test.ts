import { describe, expect, it } from 'vitest';
import {
  applyTurn,
  DEFAULT_CONFIG,
  initialState,
  legalNextSteps,
  opponentPoint,
  parseTurn,
} from '../src/index.ts';
import { position, turnTexts } from './helpers.ts';

describe('Fevga setup and movement', () => {
  it('starts in diagonally opposite corners and moves the same way round', () => {
    const state = initialState('fevga', DEFAULT_CONFIG, 0);
    expect(state.points.map((p) => p[24])).toEqual([15, 15]);
    expect(opponentPoint('fevga', 24)).toBe(12);
    expect(opponentPoint('fevga', 12)).toBe(24);
    expect(opponentPoint('fevga', 1)).toBe(13);
    // Moving forward for one player is moving forward for the other.
    expect(opponentPoint('fevga', 20)).toBe(opponentPoint('fevga', 21) - 1);
  });

  it('blocks a point held by a single opposing checker', () => {
    const state = position('fevga', { 9: 1, 1: 14 }, { 18: 1, 1: 14 }); // Their 18 is our 6.
    expect(turnTexts(state, [3, 3])).toEqual(['pass']);
  });
});

describe('the first checker', () => {
  it('must pass the opposing start before another checker moves', () => {
    const state = initialState('fevga', DEFAULT_CONFIG, 0);
    expect(turnTexts(state, [6, 5])).toEqual(['18/13 24/18']);
    expect(turnTexts(state, [6, 6])).toEqual(['24/18']); // 12 holds the opposing stack.
  });

  it('continues alone from where it stands', () => {
    const state = position('fevga', { 24: 14, 13: 1 }, { 24: 15 });
    expect(turnTexts(state, [1, 1])).toEqual(['pass']);
    expect(legalNextSteps(state, [2, 1], [])).toEqual([{ from: 13, to: 11, die: 2 }]);
  });

  it('frees the other checkers in the same turn once it reaches 11', () => {
    const state = position('fevga', { 24: 14, 13: 1 }, { 24: 15 });
    expect(turnTexts(state, [2, 1])).toEqual(['11/10 13/11', '13/11 24/23']);
  });

  it('has not passed on 12, the opposing starting point', () => {
    // The opposing stack has moved on, so our 12 is open.
    const state = position('fevga', { 24: 14, 13: 1 }, { 10: 15 });
    const partial = [{ from: 13, to: 12, die: 1 }];
    expect(legalNextSteps(state, [6, 1], partial)).toEqual([{ from: 12, to: 6, die: 6 }]);
  });
});

describe('forbidStartQuadrantPrime', () => {
  const nearly = { 24: 10, 23: 1, 22: 1, 21: 1, 20: 1, 11: 1 };

  it('forbids holding all of 19-24 at the end of a turn', () => {
    const state = position('fevga', nearly, { 1: 15 });
    const texts = turnTexts(state, [5, 1]);
    expect(texts).not.toContain('11/10 24/19');
    expect(texts.length).toBeGreaterThan(0);
  });

  it('allows it when off', () => {
    const state = position(
      'fevga',
      nearly,
      { 1: 15 },
      {
        config: { forbidStartQuadrantPrime: false },
      },
    );
    expect(turnTexts(state, [5, 1])).toContain('11/10 24/19');
  });

  it('allows passing through the formation', () => {
    const state = position('fevga', nearly, { 1: 15 });
    expect(turnTexts(state, [5, 1])).toContain('19/18 24/19');
  });

  it('is applied before counting playable dice', () => {
    // They hold our 18-13, 6 and 5, so 24/19 is the only 5, no 6 exists, and nothing follows.
    const blockers = { 6: 2, 5: 2, 4: 2, 3: 2, 2: 2, 1: 2, 18: 2, 17: 1 };
    expect(turnTexts(position('fevga', nearly, blockers), [5, 6])).toEqual(['pass']);
    const config = { forbidStartQuadrantPrime: false };
    expect(turnTexts(position('fevga', nearly, blockers, { config }), [5, 6])).toEqual(['24/19']);
  });
});

describe('forbidPrimeBeforeFullStack', () => {
  // The opposing stack on its 24 is on our 12. The points in front of it are our 11-6.
  const nearly = { 24: 9, 13: 1, 10: 1, 9: 1, 8: 1, 7: 1, 6: 1 };

  it('forbids completing the prime', () => {
    const state = position('fevga', nearly, { 24: 15 });
    const texts = turnTexts(state, [2, 1]);
    expect(texts).not.toContain('13/11 24/23');
    expect(texts).toContain('11/10 13/11');
  });

  it('allows it when off', () => {
    const state = position(
      'fevga',
      nearly,
      { 24: 15 },
      {
        config: { forbidPrimeBeforeFullStack: false },
      },
    );
    expect(turnTexts(state, [2, 1])).toContain('13/11 24/23');
  });

  it('allows it once a single opposing checker has left the stack', () => {
    const state = position('fevga', nearly, { 24: 14, 2: 1 });
    expect(turnTexts(state, [2, 1])).toContain('13/11 24/23');
  });

  it('follows the board round where our numbering wraps', () => {
    // Their stack on 16 is on our 4. In front of it lie our 3, 2, 1, 24, 23 and 22.
    const own = { 24: 8, 23: 2, 22: 1, 5: 1, 2: 1, 1: 2 };
    const state = position('fevga', own, { 16: 15 });
    expect(turnTexts(state, [2, 1])).not.toContain('23/22 5/3');
    const off = position(
      'fevga',
      own,
      { 16: 15 },
      {
        config: { forbidPrimeBeforeFullStack: false },
      },
    );
    expect(turnTexts(off, [2, 1])).toContain('23/22 5/3');
  });

  it('does not make a player break a prime that already stands', () => {
    const own = { 24: 8, 11: 2, 10: 1, 9: 1, 8: 1, 7: 1, 6: 1 };
    const state = position('fevga', own, { 24: 15 });
    const next = applyTurn(state, [1, 1], parseTurn('24/23 24/23 24/23 24/23'));
    expect(next.points[0][23]).toBe(4);
  });
});
