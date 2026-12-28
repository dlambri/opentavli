import { describe, expect, it } from 'vitest';
import {
  applyTurn,
  DEFAULT_CONFIG,
  initialState,
  previewTurn,
  legalNextSteps,
  legalTurns,
  parseTurn,
  result,
  type Dice,
} from '../src/index.ts';
import { position, turnTexts } from './helpers.ts';

/** An opponent far from the action: all on its own ace point, our 24. */
const away = { 1: 15 };

describe('Portes setup and movement', () => {
  it('sets up 2 on 24, 5 on 13, 3 on 8 and 5 on 6 for both players', () => {
    const state = initialState('portes', DEFAULT_CONFIG, 1);
    expect(state.turn).toBe(1);
    for (const points of state.points) {
      expect(points.flatMap((n, p) => (n ? [[p, n]] : []))).toEqual([
        [6, 5],
        [8, 3],
        [13, 5],
        [24, 2],
      ]);
    }
  });

  it('moves towards point 1 and mirrors the opponent as 25 - p', () => {
    const state = initialState('portes', DEFAULT_CONFIG, 0);
    // Our 24, 13, 8 and 6 are their 1, 12, 17 and 19. Their 6-point is our 19.
    const from24 = turnTexts(state, [5, 5]).filter((turn) => turn.includes('24/'));
    expect(from24).toEqual([]);
  });

  it('blocks a point held by two opponents but not one held by a single checker', () => {
    expect(turnTexts(position('portes', { 20: 1 }, { 8: 2, 1: 13 }), [3, 3])).toEqual(['pass']);
    expect(turnTexts(position('portes', { 20: 1 }, { 8: 1, 1: 14 }), [3, 2])).toContain(
      '17/15 20/17*',
    );
  });

  it('requires each step of a combined move to land on a legal point', () => {
    // 20 to 15 needs 17 or 18, and both are blocked.
    const state = position('portes', { 20: 1 }, { 8: 2, 7: 2, 1: 11 });
    expect(turnTexts(state, [3, 2])).toEqual(['pass']);
  });

  it('sends a hit checker to the bar', () => {
    const state = position('portes', { 20: 1, 6: 14 }, { 8: 1, 1: 14 });
    const next = applyTurn(state, [3, 1], parseTurn('20/17* 6/5'));
    expect(next.points[1][25]).toBe(1);
    expect(next.points[1][8]).toBe(0);
    expect(next.turn).toBe(1);
  });

  it('plays doubles four times', () => {
    expect(turnTexts(position('portes', { 23: 1 }, away), [2, 2])).toEqual([
      '17/15 19/17 21/19 23/21',
    ]);
  });
});

describe('Portes bar', () => {
  it('enters bar checkers before any other move', () => {
    const state = position('portes', { 25: 2, 6: 5 }, away);
    expect(turnTexts(state, [3, 2])).toEqual(['bar/22 bar/23']);
  });

  it('passes when the bar checker cannot enter', () => {
    const state = position('portes', { 25: 1, 13: 5 }, { 6: 2, 5: 2, 1: 11 });
    expect(turnTexts(state, [6, 5])).toEqual(['pass']);
  });

  it('can hit while entering', () => {
    const state = position('portes', { 25: 1 }, { 6: 1, 1: 14 });
    expect(turnTexts(state, [6, 6])).toEqual(['13/7 19/13 7/1 bar/19*']);
  });
});

describe('Portes dice usage', () => {
  it('uses both dice whenever some order allows it', () => {
    const state = position('portes', { 13: 1, 2: 1 }, { 13: 2, 1: 13 });
    // Our 12 is blocked, so the 1 must be 2/1 or follow 13/7.
    expect(turnTexts(state, [6, 1])).toEqual(['13/7 2/1', '13/7 7/6']);
  });

  it('must play the larger die when either but not both can be played', () => {
    // 20/14 or 20/15 works, but 9 is blocked.
    const state = position('portes', { 20: 1 }, { 16: 2, 1: 13 });
    expect(turnTexts(state, [6, 5])).toEqual(['20/14']);
    expect(legalNextSteps(state, [5, 6], [])).toEqual([{ from: 20, to: 14, die: 6 }]);
  });

  it('plays the smaller die when the larger cannot be played', () => {
    const state = position('portes', { 20: 1 }, { 16: 2, 11: 2, 1: 11 });
    expect(turnTexts(state, [6, 5])).toEqual(['20/15']);
  });

  it('offers only steps that can still lead to a legal turn', () => {
    // Our 4 and 3 are blocked by their 21 and 22. After 7/6 no 6 could be played.
    const state = position('portes', { 10: 1, 7: 1 }, { 21: 2, 22: 2, 1: 11 });
    expect(legalNextSteps(state, [6, 1], [])).toEqual([
      { from: 10, to: 9, die: 1 },
      { from: 7, to: 1, die: 6 },
    ]);
  });

  it('rejects illegal turns, partial turns and bad dice', () => {
    const state = initialState('portes', DEFAULT_CONFIG, 0);
    expect(() => applyTurn(state, [3, 1], parseTurn('8/5'))).toThrow(/incomplete/i);
    expect(() => applyTurn(state, [3, 1], parseTurn('8/5 8/5'))).toThrow(/illegal/i);
    expect(() => applyTurn(state, [3, 1], [])).toThrow(/incomplete/i);
    expect(() => legalTurns(state, [0, 7] as unknown as Dice)).toThrow(/dice/i);
  });

  it('previews a partial turn without passing the move', () => {
    const state = position('portes', { 20: 1, 6: 14 }, { 8: 1, 1: 14 }, { turn: 0 });
    const preview = previewTurn(state, [3, 1], parseTurn('20/17*'));
    expect(preview.turn).toBe(0);
    expect(preview.points[0][17]).toBe(1);
    expect(preview.points[1][25]).toBe(1);
    expect(previewTurn(state, [3, 1], [])).toEqual(state);
    expect(() => previewTurn(state, [3, 1], parseTurn('20/15'))).toThrow(/illegal/i);
  });

  it('accepts the steps in any legal order', () => {
    const state = initialState('portes', DEFAULT_CONFIG, 0);
    const one = applyTurn(state, [3, 1], parseTurn('8/5 6/5'));
    const other = applyTurn(state, [3, 1], parseTurn('6/5 8/5'));
    expect(one).toEqual(other);
  });
});

describe('bearing off', () => {
  it('needs every remaining checker in the home board', () => {
    expect(turnTexts(position('portes', { 7: 1, 6: 1 }, away), [6, 6])).toEqual([
      '1/off(6) 6/off 7/1',
    ]);
    expect(turnTexts(position('portes', { 8: 1, 1: 1 }, away), [1, 1])).toEqual([
      '1/off 6/5 7/6 8/7',
      '5/4 6/5 7/6 8/7',
    ]);
  });

  it('uses a larger die only from the highest point', () => {
    expect(turnTexts(position('portes', { 4: 1, 2: 1 }, away), [6, 5])).toEqual([
      '2/off(5) 4/off(6)',
    ]);
    // With a checker on 6, a 5 cannot bear off from 4.
    expect(turnTexts(position('portes', { 6: 2, 4: 1 }, away), [5, 5])).toEqual([
      '1/off(5) 4/off(5) 6/1 6/1',
    ]);
  });

  it('is optional: a smaller move inside the home board is allowed', () => {
    expect(turnTexts(position('portes', { 6: 1, 1: 2 }, away), [1, 2])).toContain('4/3 6/4');
  });

  it('wins 1 point, or 2 if the loser has borne off nothing', () => {
    const single = position('portes', { 1: 1 }, { 1: 14 });
    expect(result(single)).toBeNull();
    const won = applyTurn(single, [2, 1], parseTurn('1/off'));
    expect(result(won)).toEqual({ type: 'win', winner: 0, points: 1, reason: 'bearOff' });

    const double = applyTurn(
      position('portes', { 1: 1 }, { 25: 1, 20: 14 }),
      [1, 1],
      parseTurn('1/off'),
    );
    expect(result(double)).toEqual({ type: 'win', winner: 0, points: 2, reason: 'bearOff' });
    expect(() => legalTurns(won, [1, 1])).toThrow(/over/i);
  });
});

describe('allowHitAndRunInHome', () => {
  const placement = [
    { 8: 1, 1: 1 },
    { 20: 1, 1: 14 },
  ] as const; // Their 20 is our 5.

  it('lets the hitting checker continue by default', () => {
    expect(turnTexts(position('portes', ...placement), [3, 1])).toContain('5/4 8/5*');
  });

  it('keeps the hitting checker in place when off', () => {
    const state = position('portes', ...placement, { config: { allowHitAndRunInHome: false } });
    const texts = turnTexts(state, [3, 1]);
    expect(texts).not.toContain('5/4 8/5*');
    expect(texts).toContain('7/4 8/7');
  });

  it('is applied before counting playable dice', () => {
    // After 8/5* the hitter may not bear off with the 6, so only 8/2 uses both dice.
    const state = position(
      'portes',
      { 8: 1 },
      { 20: 1, 1: 14 },
      { config: { allowHitAndRunInHome: false } },
    );
    expect(turnTexts(state, [6, 3])).toEqual(['2/off(3) 8/2']);
  });

  it('still lets another checker leave the point of the hit', () => {
    const state = position(
      'portes',
      { 6: 2 },
      { 20: 1, 1: 14 },
      { config: { allowHitAndRunInHome: false } },
    );
    expect(turnTexts(state, [1, 1])).toEqual(['4/3 5/4 6/5 6/5*']);
  });

  it('does not restrict a hit outside the home board', () => {
    const state = position(
      'portes',
      { 10: 1 },
      { 18: 1, 1: 14 },
      { config: { allowHitAndRunInHome: false } },
    );
    expect(turnTexts(state, [3, 1])).toContain('10/7* 7/6');
  });
});
