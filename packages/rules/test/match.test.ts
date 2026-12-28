import { describe, expect, it } from 'vitest';
import {
  applyGameOutcome,
  createMatch,
  DEFAULT_CONFIG,
  openingStarter,
  startNextGame,
  type GameOutcome,
  type MatchState,
  type Player,
} from '../src/index.ts';

const win = (winner: Player, points: 1 | 2 = 1): GameOutcome => ({ type: 'win', winner, points });
const draw: GameOutcome = { type: 'draw' };

const play = (match: MatchState, ...outcomes: GameOutcome[]): MatchState =>
  outcomes.reduce(applyGameOutcome, match);

describe('opening roll', () => {
  it('starts the higher die and rerolls ties', () => {
    expect(openingStarter([5, 2])).toBe(0);
    expect(openingStarter([1, 4])).toBe(1);
    expect(openingStarter([3, 3])).toBeNull();
  });
});

describe('tavli match', () => {
  const tavli = createMatch({ type: 'tavli', target: 5 }, DEFAULT_CONFIG, 0);

  it('rotates Portes, Plakoto, Fevga', () => {
    const variants = [tavli.variant];
    let match = tavli;
    for (const winner of [0, 1, 0, 1] as const) {
      match = applyGameOutcome(match, win(winner));
      variants.push(match.variant);
    }
    expect(variants).toEqual(['portes', 'plakoto', 'fevga', 'portes', 'plakoto']);
  });

  it('has the winner of a game start the next', () => {
    const match = play(tavli, win(1));
    expect(match).toMatchObject({ starter: 1, gameNumber: 2, scores: [0, 1] });
    expect(startNextGame(match)).toMatchObject({ variant: 'plakoto', turn: 1 });
  });

  it('ends when a player reaches the target', () => {
    const match = play(tavli, win(0, 2), win(0, 2), win(0, 2));
    expect(match).toMatchObject({ scores: [6, 0], over: true, winner: 0 });
    expect(() => applyGameOutcome(match, win(0))).toThrow(/over/i);
    expect(() => startNextGame(match)).toThrow(/over/i);
  });

  it('replays Plakoto after a draw by default, with the same starter', () => {
    const match = play(tavli, win(1), draw);
    expect(match).toMatchObject({
      variant: 'plakoto',
      starter: 1,
      scores: [0, 1],
      gameNumber: 3,
      over: false,
    });
    expect(play(match, win(0)).variant).toBe('fevga');
  });

  it('advances after a draw when configured, with the same starter', () => {
    const advancing = createMatch(
      { type: 'tavli', target: 5 },
      { ...DEFAULT_CONFIG, afterDraw: 'advance' },
      0,
    );
    expect(play(advancing, win(1), draw)).toMatchObject({ variant: 'fevga', starter: 1 });
  });

  it.each([3, 5, 7] as const)('can be played to %i points', (target) => {
    let match = createMatch({ type: 'tavli', target }, DEFAULT_CONFIG, 1);
    for (let i = 0; i < target; i++) {
      expect(match.over).toBe(false);
      match = applyGameOutcome(match, win(1));
    }
    expect(match.over).toBe(true);
  });
});

describe('other formats', () => {
  it.each(['replay', 'advance'] as const)(
    'keeps the variant after a draw in a single-variant match (%s)',
    (afterDraw) => {
      const match = createMatch(
        { type: 'variant', variant: 'plakoto', target: 3 },
        { ...DEFAULT_CONFIG, afterDraw },
        0,
      );
      expect(play(match, draw)).toMatchObject({ variant: 'plakoto', starter: 0, over: false });
      expect(play(match, win(1))).toMatchObject({ variant: 'plakoto', starter: 1 });
    },
  );

  it('ends a single game after one game, drawn or won', () => {
    const game = createMatch({ type: 'game', variant: 'plakoto' }, DEFAULT_CONFIG, 0);
    expect(play(game, draw)).toMatchObject({ over: true, winner: null, scores: [0, 0] });
    expect(play(game, win(1, 2))).toMatchObject({ over: true, winner: 1, scores: [0, 2] });
  });
});
