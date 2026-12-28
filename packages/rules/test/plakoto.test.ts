import { describe, expect, it } from 'vitest';
import { applyTurn, DEFAULT_CONFIG, initialState, parseTurn, result } from '../src/index.ts';
import { position, turnTexts } from './helpers.ts';

describe('Plakoto setup and pinning', () => {
  it('starts with all checkers on the 24-point of each player', () => {
    const state = initialState('plakoto', DEFAULT_CONFIG, 0);
    expect(state.points.map((p) => p[24])).toEqual([15, 15]);
  });

  it('pins a single checker instead of hitting it', () => {
    const state = position('plakoto', { 20: 1, 6: 14 }, { 8: 1, 1: 14 }); // Their 8 is our 17.
    const next = applyTurn(state, [3, 1], parseTurn('20/17^ 6/5'));
    expect(next.points[1][8]).toBe(1);
    expect(next.points[1][25]).toBe(0);
    expect(next.pinned).toEqual([[], [8]]);
  });

  it('does not let a pinned checker move', () => {
    const state = position('plakoto', { 17: 1 }, { 8: 2, 1: 13 }, { pinned: [[17], []] });
    expect(turnTexts(state, [2, 1])).toEqual(['pass']);
  });

  it('frees the checker only when every pinning checker has left', () => {
    const state = position('plakoto', { 17: 2 }, { 8: 1, 1: 14 }, { pinned: [[], [8]] });
    const one = applyTurn(state, [2, 1], parseTurn('17/15 15/14'));
    expect(one.pinned[1]).toEqual([8]);
    const both = applyTurn(state, [2, 1], parseTurn('17/15 17/16'));
    expect(both.pinned[1]).toEqual([]);
  });

  it('blocks a point held by two opponents', () => {
    const state = position('plakoto', { 20: 1 }, { 8: 2, 1: 13 });
    expect(turnTexts(state, [3, 3])).toEqual(['pass']);
  });

  it('blocks a point where one opponent pins our checker', () => {
    const state = position('plakoto', { 20: 1, 17: 1 }, { 8: 1, 1: 14 }, { pinned: [[17], []] });
    expect(turnTexts(state, [3, 3])).toEqual(['pass']);
  });

  it('lets more checkers join a pin', () => {
    const state = position('plakoto', { 20: 1, 17: 1 }, { 8: 1, 1: 14 }, { pinned: [[], [8]] });
    const next = applyTurn(state, [3, 1], parseTurn('20/17 17/16'));
    expect(next.points[0][17]).toBe(1);
    expect(next.pinned[1]).toEqual([8]);
  });
});

describe('allowBearOffWhilePinnedInHome', () => {
  // Our checker on 3 is pinned by their checker on 22.
  const own = { 5: 2, 3: 1 };
  const opponent = { 22: 1, 1: 14 };
  const pinned: [number[], number[]] = [[3], []];

  it('allows bearing off by default', () => {
    const state = position('plakoto', own, opponent, { pinned });
    expect(turnTexts(state, [6, 5])).toEqual(['5/off 5/off(6)']);
  });

  it('forbids bearing off when false', () => {
    const state = position('plakoto', own, opponent, {
      pinned,
      config: { allowBearOffWhilePinnedInHome: false },
    });
    expect(turnTexts(state, [6, 5])).toEqual(['pass']);
    expect(turnTexts(state, [6, 1])).toEqual(['5/4']);
  });

  it('counts a pinned checker as the highest one', () => {
    const state = position('plakoto', { 5: 1, 2: 1 }, { 20: 1, 1: 14 }, { pinned: [[5], []] });
    expect(turnTexts(state, [4, 3])).toEqual(['pass']);
  });

  it('does not bear off while a checker is pinned outside the home board', () => {
    const state = position('plakoto', { 10: 1, 5: 1 }, { 15: 1, 1: 14 }, { pinned: [[10], []] });
    expect(turnTexts(state, [6, 5])).toEqual(['pass']);
  });
});

describe('the mother rule', () => {
  it('wins 2 points when the mana is pinned and the pinner has left the start', () => {
    const state = position('plakoto', { 3: 1, 2: 13 }, { 24: 1, 1: 13 });
    const next = applyTurn(state, [6, 2], parseTurn('3/1^'));
    expect(result(next)).toEqual({ type: 'win', winner: 0, points: 2, reason: 'mana' });
  });

  it('continues while the pinner still has checkers on the start, then wins in mid-turn', () => {
    const state = position('plakoto', { 24: 1, 3: 1 }, { 24: 1, 12: 14 });
    const pinnedNow = applyTurn(state, [2, 2], parseTurn('3/1^ 24/22'));
    expect(result(pinnedNow)).toMatchObject({ winner: 0, reason: 'mana' });

    const two = position('plakoto', { 24: 2, 3: 1 }, { 24: 1, 6: 14 });
    const held = applyTurn(two, [2, 1], parseTurn('3/1^ 24/23'));
    expect(result(held)).toBeNull();
    expect(held.turn).toBe(1);
  });

  it('awards the win once the last checker leaves the start while the pin holds', () => {
    const state = position('plakoto', { 24: 1, 1: 1 }, { 24: 1, 6: 14 }, { pinned: [[], [24]] });
    const next = applyTurn(state, [3, 1], parseTurn('24/21'));
    expect(result(next)).toEqual({ type: 'win', winner: 0, points: 2, reason: 'mana' });
  });

  it('is a draw when both manas are pinned', () => {
    // Our mana is pinned by their checkers, which have not all left their start.
    const state = position(
      'plakoto',
      { 24: 1, 3: 1, 12: 13 },
      { 24: 1, 1: 14 },
      { pinned: [[24], []] },
    );
    const next = applyTurn(state, [2, 1], parseTurn('3/1^'));
    expect(result(next)).toEqual({ type: 'draw', reason: 'bothManasPinned' });
  });

  it('does not end the game when a checker is pinned elsewhere', () => {
    const state = position('plakoto', { 2: 1 }, { 23: 1, 1: 13 }, { pinned: [[], [23]] });
    expect(result(state)).toBeNull();
  });
});
