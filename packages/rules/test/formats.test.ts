import { describe, expect, it } from 'vitest';
import {
  decode,
  DEFAULT_CONFIG,
  encode,
  exportGame,
  importGame,
  initialState,
  replayGame,
  type GameRecord,
} from '../src/index.ts';
import { position } from './helpers.ts';

describe('position format', () => {
  it('has the documented form', () => {
    expect(encode(initialState('portes', DEFAULT_CONFIG, 0))).toBe(
      '1.portes.b10e4c1e5.b10e4c1e5.0-0.1.hbqp',
    );
    expect(encode(initialState('fevga', DEFAULT_CONFIG, 1))).toBe('1.fevga.o23.o23.0-0.2.hbqp');
  });

  it('keeps bar, borne-off and pinned checkers and the config', () => {
    const bar = position(
      'portes',
      { 25: 2, 3: 4 },
      { 25: 1, 6: 2 },
      {
        turn: 1,
        config: { allowHitAndRunInHome: false, afterDraw: 'advance' },
      },
    );
    expect(encode(bar)).toBe('1.portes.21d2.18b5.2-1.2.baqp');
    expect(decode(encode(bar))).toEqual(bar);

    // Counts alone cannot tell these two apart.
    const ours = position('plakoto', { 17: 1 }, { 8: 1 }, { pinned: [[17], []] });
    const theirs = position('plakoto', { 17: 1 }, { 8: 1 }, { pinned: [[], [8]] });
    expect(encode(ours)).not.toBe(encode(theirs));
    expect(decode(encode(ours))).toEqual(ours);
    expect(decode(encode(theirs))).toEqual(theirs);
  });

  it('writes a config with every flag off as -', () => {
    const state = initialState(
      'fevga',
      {
        allowHitAndRunInHome: false,
        allowBearOffWhilePinnedInHome: false,
        afterDraw: 'replay',
        forbidStartQuadrantPrime: false,
        forbidPrimeBeforeFullStack: false,
      },
      0,
    );
    expect(encode(state)).toBe('1.fevga.o23.o23.0-0.1.-');
    expect(decode(encode(state))).toEqual(state);
  });

  it.each([
    ['', 'empty'],
    ['2.portes.b10e4c1e5.b10e4c1e5.0-0.1.hbqp', 'unknown version'],
    ['1.chess.b10e4c1e5.b10e4c1e5.0-0.1.hbqp', 'unknown variant'],
    ['1.portes.b10e4c1e4.b10e4c1e5.0-0.1.hbqp', '23 points'],
    ['1.portes.b1010e4c1e5.b10e4c1e5.0-0.1.hbqp', 'too many points'],
    ['1.portes.b91e4c1e5.b10e4c1e5.0-0.1.hbqp', 'gap too long'],
    ['1.portes.o1a21.24.0-0.1.hbqp', '16 checkers'],
    ['1.portes.o23.24.1-0.1.hbqp', '16 checkers with the bar'],
    ['1.portes.a23.23a.0-0.1.hbqp', 'both players on one point'],
    ['1.portes.A23.23b.0-0.1.hbqp', 'pin outside Plakoto'],
    ['1.plakoto.a23.23a.0-0.1.hbqp', 'shared point without a pin'],
    ['1.plakoto.A23.24.0-0.1.hbqp', 'pin without a pinner'],
    ['1.plakoto.A23.23A.0-0.1.hbqp', 'both pinned on one point'],
    ['1.plakoto.a23.24.1-0.1.hbqp', 'bar outside Portes'],
    ['1.portes.24.24.0-0.1.hbqp', 'both players finished'],
    ['1.portes.b10e4c1e5.b10e4c1e5.0-0.3.hbqp', 'unknown player'],
    ['1.portes.b10e4c1e5.b10e4c1e5.0-0.1.bh', 'config out of order'],
    ['1.portes.b10e4c1e5.b10e4c1e5.0-0.1.hbqp.x', 'extra field'],
  ])('rejects %j (%s)', (text) => {
    expect(() => decode(text)).toThrow();
  });
});

describe('game notation', () => {
  it('imports, replays and exports the same text', () => {
    const start = decode('1.portes.21c2.18a5.0-0.1.hbqp');
    const record: GameRecord = {
      start,
      turns: [
        {
          dice: [6, 3],
          steps: [
            { from: 3, to: 0, die: 6 },
            { from: 3, to: 0, die: 3 },
          ],
        },
        {
          dice: [1, 1],
          steps: [
            { from: 6, to: 5, die: 1 },
            { from: 5, to: 4, die: 1 },
            { from: 4, to: 3, die: 1 },
            { from: 3, to: 2, die: 1 },
          ],
        },
        {
          dice: [2, 5],
          steps: [
            { from: 3, to: 1, die: 2 },
            { from: 1, to: 0, die: 5 },
          ],
        },
      ],
      termination: { type: 'normal' },
    };
    const exported = exportGame(record);
    expect(exported).toBe(`[Format "OpenTavli Game 1"]
[RulesVersion "1"]
[Start "1.portes.21c2.18a5.0-0.1.hbqp"]
[Termination "normal"]
[Result "1+1"]

1. 63: 3/off(6) 3/off
2. 11: 6/5 5/4 4/3 3/2
3. 25: 3/1 1/off(5)
`);
    expect(importGame(exported)).toEqual(record);
    expect(replayGame(record)).toHaveLength(4);
  });

  it.each([
    ['1. 63: 3/off(6) 3/off', '1. 63: 3/off(6)', 'an incomplete turn'],
    ['1. 63: 3/off(6) 3/off', '1. 63: 3/2 3/off', 'a step with the wrong die'],
    ['2. 11:', '4. 11:', 'a wrong turn number'],
    ['[Result "1+1"]', '[Result "2+1"]', 'a wrong result'],
    ['[Termination "normal"]', '[Termination "adjourned"]', 'an unknown termination'],
    ['[RulesVersion "1"]', '[RulesVersion "99"]', 'an unsupported rules version'],
    ['3. 25: 3/1 1/off(5)\n', '', 'an unfinished game with a normal termination'],
  ])('rejects a game when %j becomes %j (%s)', (from, to) => {
    const valid = `[Format "OpenTavli Game 1"]
[RulesVersion "1"]
[Start "1.portes.21c2.18a5.0-0.1.hbqp"]
[Termination "normal"]
[Result "1+1"]

1. 63: 3/off(6) 3/off
2. 11: 6/5 5/4 4/3 3/2
3. 25: 3/1 1/off(5)
`;
    expect(() => importGame(valid)).not.toThrow();
    expect(valid).toContain(from);
    expect(() => importGame(valid.replace(from, to))).toThrow();
  });

  it('marks hits and pins and rejects wrong marks', () => {
    const record: GameRecord = {
      start: position('portes', { 20: 1, 6: 14 }, { 8: 1, 1: 14 }),
      turns: [
        {
          dice: [3, 1],
          steps: [
            { from: 20, to: 17, die: 3 },
            { from: 17, to: 16, die: 1 },
          ],
        },
      ],
      termination: { type: 'unfinished' },
    };
    const exported = exportGame(record);
    expect(exported).toContain('1. 31: 20/17* 17/16\n');
    expect(importGame(exported)).toEqual(record);
    expect(() => importGame(exported.replace('17*', '17'))).toThrow(/hit or pin/i);
  });

  it('records resignations and timeouts', () => {
    const start = initialState('plakoto', DEFAULT_CONFIG, 0);
    const resigned: GameRecord = {
      start,
      turns: [],
      termination: { type: 'resignation', winner: 1, points: 2 },
    };
    expect(exportGame(resigned)).toContain('[Result "2+2"]');
    expect(importGame(exportGame(resigned))).toEqual(resigned);
    const timeout: GameRecord = { start, turns: [], termination: { type: 'timeout', winner: 0 } };
    expect(importGame(exportGame(timeout))).toEqual(timeout);
  });

  it('refuses a normal termination for an unfinished game', () => {
    expect(() =>
      exportGame({
        start: initialState('portes', DEFAULT_CONFIG, 0),
        turns: [],
        termination: { type: 'normal' },
      }),
    ).toThrow(/not finished/i);
  });
});
