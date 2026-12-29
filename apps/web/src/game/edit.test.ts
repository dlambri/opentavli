import { decode, DEFAULT_CONFIG, encode, initialState, type GameState } from '@opentavli/rules';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { addChecker, clearBoard, isPossible, removeChecker } from './edit.ts';

const empty = (variant: GameState['variant']) =>
  clearBoard(initialState(variant, DEFAULT_CONFIG, 0));
/** Applies changes that must all be possible. */
const build = (start: GameState, ...changes: [0 | 1, number][]): GameState =>
  changes.reduce((state, [player, point]) => {
    const next = addChecker(state, player, point);
    if (!next) throw new Error(`No room on ${point}`);
    return next;
  }, start);

describe('addChecker', () => {
  it('takes checkers from those that are off, until all 15 are on the board', () => {
    let state = empty('portes');
    for (let i = 0; i < 15; i++) state = build(state, [0, 6]);
    expect(state.points[0][6]).toBe(15);
    expect(state.points[0][0]).toBe(0);
    expect(addChecker(state, 0, 5)).toBeNull();
  });

  it('keeps the players apart in Portes and Fevga', () => {
    expect(addChecker(build(empty('portes'), [0, 6]), 1, 19)).toBeNull();
    // Black's 18 is White's 6.
    expect(addChecker(build(empty('fevga'), [0, 6]), 1, 18)).toBeNull();
  });

  it('has a bar only in Portes', () => {
    expect(build(empty('portes'), [1, 25]).points[1][25]).toBe(1);
    expect(addChecker(empty('plakoto'), 1, 25)).toBeNull();
  });

  it('pins a single checker in Plakoto', () => {
    const state = build(empty('plakoto'), [1, 13], [0, 12], [0, 12]);
    expect(state.pinned).toEqual([[], [13]]);
    expect(addChecker(state, 1, 13)).toBeNull();
    expect(isPossible(state)).toBe(true);
  });

  it('puts a single checker below several in Plakoto', () => {
    const state = build(empty('plakoto'), [1, 13], [1, 13], [0, 12]);
    expect(state.pinned).toEqual([[12], []]);
    expect(addChecker(state, 0, 12)).toBeNull();
  });
});

describe('removeChecker', () => {
  it('takes the pinning checkers first and then frees the pinned one', () => {
    let state: GameState | null = build(empty('plakoto'), [1, 13], [0, 12], [0, 12]);
    state = removeChecker(state, 0, 12);
    expect(state?.pinned).toEqual([[], [13]]);
    state = state && removeChecker(state, 0, 12);
    expect(state?.pinned).toEqual([[], []]);
    expect(state?.points[1][13]).toBe(1);
    state = state && removeChecker(state, 0, 12);
    expect(state?.points[1][13]).toBe(0);
    expect(state && removeChecker(state, 0, 12)).toBeNull();
  });

  it('empties the bar whoever is asked for', () => {
    expect(removeChecker(build(empty('portes'), [1, 25]), 0, 25)?.points[1][25]).toBe(0);
  });
});

it('only ever makes positions that the rules accept, except for an empty board', async () => {
  const change = fc.record({
    add: fc.boolean(),
    player: fc.constantFrom(0 as const, 1 as const),
    point: fc.integer({ min: 1, max: 25 }),
  });
  await fc.assert(
    fc.property(
      fc.constantFrom('portes' as const, 'plakoto' as const, 'fevga' as const),
      fc.array(change, { maxLength: 60 }),
      (variant, changes) => {
        let state = empty(variant);
        expect(isPossible(state)).toBe(false);
        for (const { add, player, point } of changes) {
          state = (add ? addChecker : removeChecker)(state, player, point) ?? state;
          if (state.points[0][0] === 15 && state.points[1][0] === 15) continue;
          expect(decode(encode(state))).toEqual(state);
        }
      },
    ),
  );
});
