import { describe, expect, it } from 'vitest';
import { pairUp, REMATCH_AFTER_MS, type Waiting } from '../src/tournaments/pairing.ts';

const player = (id: string, change: Partial<Waiting> = {}): Waiting => ({
  id,
  points: 0,
  rating: 1500,
  lastOpponent: null,
  waitedMs: 1000,
  ...change,
});

describe('pairing in a tournament', () => {
  it('needs two people', () => {
    expect(pairUp([])).toEqual([]);
    expect(pairUp([player('a')])).toEqual([]);
  });

  it('brings people with similar points together, then with similar ratings', () => {
    const players = [
      player('a', { points: 0, rating: 1900 }),
      player('b', { points: 4, rating: 1300 }),
      player('c', { points: 0, rating: 1200 }),
      player('d', { points: 4, rating: 1200 }),
    ];
    expect(pairUp(players)).toEqual([
      ['b', 'd'],
      ['a', 'c'],
    ]);
  });

  it('leaves out the one who came last if the number is odd', () => {
    const players = [player('a', { waitedMs: 0 }), player('b'), player('c')];
    expect(pairUp(players)).toEqual([['b', 'c']]);
  });

  it('avoids the same opponent twice in a row, but not for ever', () => {
    const a = player('a', { points: 2, lastOpponent: 'b' });
    const b = player('b', { points: 2, lastOpponent: 'a' });
    expect(pairUp([a, b])).toEqual([]);
    expect(pairUp([a, b, player('c'), player('d')])).toEqual([
      ['a', 'c'],
      ['b', 'd'],
    ]);
    // Someone new gets a match at once, although they came last.
    expect(pairUp([a, b, player('c', { waitedMs: 0 })])).toHaveLength(1);
    // The two at the end have just met, so the pair before them helps out.
    const low = { points: 0 };
    const stuck = [player('c', { points: 4 }), player('d', { points: 4 })];
    const last = [
      { ...a, ...low },
      { ...b, ...low },
    ];
    expect(pairUp([...stuck, ...last])).toEqual([
      ['c', 'a'],
      ['d', 'b'],
    ]);
    const patient = [a, b].map((p) => ({ ...p, waitedMs: REMATCH_AFTER_MS }));
    expect(pairUp(patient)).toEqual([['a', 'b']]);
  });
});
