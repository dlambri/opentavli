import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createPlay,
  DEFAULT_CONFIG,
  legalTurns,
  type Dice,
  type MatchPlay,
  type PlayAction,
} from '../src/index.ts';
import { position } from './helpers.ts';

const play = (game: MatchPlay, ...actions: PlayAction[]) => actions.reduce(applyAction, game);
const opening = (dice: Dice): PlayAction => ({ type: 'opening', dice });
const roll = (dice: Dice): PlayAction => ({ type: 'roll', dice });

/** Deterministic play: cycles through dice and always takes the first legal turn. */
function playOut(start: MatchPlay, stop: (game: MatchPlay) => boolean): MatchPlay {
  let game = start;
  for (let i = 0; !stop(game); i++) {
    if (i > 20_000) throw new Error('The match does not end');
    const dice: Dice = [((i * 5) % 6) + 1, ((i * 7 + Math.floor(i / 6)) % 6) + 1];
    if (game.phase === 'opening') game = play(game, opening([6, 1]));
    else if (game.phase === 'roll') game = play(game, roll(dice));
    else if (game.phase === 'gameOver') game = play(game, { type: 'next' });
    else if (game.dice) {
      const [steps = []] = legalTurns(game.state, game.dice);
      game = play(game, { type: 'turn', steps });
    }
  }
  return game;
}

const tavli = createPlay({ type: 'tavli', target: 3 }, DEFAULT_CONFIG);

describe('a match', () => {
  it('rerolls a tied opening and lets the higher die start', () => {
    const tied = play(tavli, opening([4, 4]));
    expect(tied).toMatchObject({ phase: 'opening', opening: [4, 4], match: null });
    const started = play(tied, opening([2, 5]));
    expect(started).toMatchObject({ phase: 'roll', match: { starter: 1 }, state: { turn: 1 } });
  });

  it('rejects actions out of order', () => {
    expect(() => play(tavli, roll([1, 2]))).toThrow(/phase opening/);
    expect(() => play(tavli, opening([2, 1]), opening([2, 1]))).toThrow(/phase roll/);
    expect(() => play(tavli, opening([2, 1]), { type: 'next' })).toThrow();
  });

  it('plays a tavli match to the end through different variants', () => {
    const afterFirst = playOut(tavli, (game) => game.phase === 'gameOver');
    expect(afterFirst.result).not.toBeNull();
    const next = play(afterFirst, { type: 'next' });
    expect(next.state.variant).toBe('plakoto');
    expect(next).toMatchObject({ phase: 'roll', turns: [], opening: null, result: null });
    const end = playOut(next, (game) => game.phase === 'matchOver');
    expect(Math.max(...(end.match?.scores ?? []))).toBeGreaterThanOrEqual(3);
  });
});

describe('resigning', () => {
  const started = play(tavli, opening([6, 1])); // White starts and has borne off nothing.
  const pass = (game: MatchPlay): MatchPlay => {
    const rolled = play(game, roll([2, 1]));
    const [steps = []] = legalTurns(rolled.state, [2, 1]);
    return play(rolled, { type: 'turn', steps });
  };
  const offer: PlayAction = { type: 'resign', player: 0, points: 1 };

  it('ends the game at once for 2 points, on either turn', () => {
    const game = play(started, { type: 'resign', player: 1, points: 2 });
    expect(game).toMatchObject({
      phase: 'gameOver',
      result: { winner: 0, points: 2, reason: 'resignation' },
      match: { scores: [2, 0], gameNumber: 2 },
    });
    const next = play(game, { type: 'next' });
    expect(next.previousResult).toEqual(game.result);
  });

  it('ends the game at once for 1 point after bearing off', () => {
    const state = position('portes', { 1: 14 }, { 1: 10 });
    const game = play({ ...started, state }, offer);
    expect(game.result).toMatchObject({ winner: 1, points: 1 });
  });

  it('needs an answer for 1 point before bearing off, while play goes on', () => {
    const offered = play(started, offer);
    expect(offered).toMatchObject({ phase: 'roll', resignOffers: [true, false] });
    expect(play(offered, { type: 'answerResign', player: 1, accept: true })).toMatchObject({
      phase: 'gameOver',
      match: { scores: [0, 1], starter: 1 },
    });
    const declined = play(offered, { type: 'answerResign', player: 1, accept: false });
    expect(declined).toMatchObject({ phase: 'roll', resignOffers: [false, false] });
    expect(() => play(offered, { type: 'answerResign', player: 0, accept: true })).toThrow();
    expect(() => play(declined, { type: 'answerResign', player: 1, accept: true })).toThrow();
  });

  it('expires when the opponent completes a turn, not when the offering player does', () => {
    const afterOwnTurn = pass(play(started, offer));
    expect(afterOwnTurn.resignOffers).toEqual([true, false]);
    expect(pass(afterOwnTurn).resignOffers).toEqual([false, false]);
  });

  it('allows one offer per player per turn', () => {
    const withdrawn = play(started, offer, { type: 'withdrawResign', player: 0 });
    expect(withdrawn.resignOffers).toEqual([false, false]);
    expect(() => play(withdrawn, offer)).toThrow(/one resignation offer/i);
    expect(play(withdrawn, { ...offer, player: 1 }).resignOffers).toEqual([false, true]);
    expect(play(pass(withdrawn), offer).resignOffers).toEqual([true, false]);
    expect(() => play(withdrawn, { type: 'withdrawResign', player: 0 })).toThrow();
  });
});

describe('losing the match at once', () => {
  it.each([
    ['resignMatch', 'resignation'],
    ['timeout', 'timeout'],
  ] as const)('%s', (type, endedBy) => {
    const game = play(tavli, opening([6, 1]), roll([3, 1]), { type, player: 0 });
    expect(game).toMatchObject({
      phase: 'matchOver',
      endedBy,
      dice: null,
      match: { over: true, winner: 1, scores: [0, 0] },
    });
    expect(() => play(game, { type, player: 1 })).toThrow();
  });
});

it('counts the rolls of each game from 0, opening rolls included', () => {
  const game = play(tavli, opening([4, 4]), opening([6, 1]), roll([3, 1]));
  expect(game.rolls).toBe(3);
  const next = play(game, { type: 'resign', player: 0, points: 2 }, { type: 'next' });
  expect(next.rolls).toBe(0);
});
