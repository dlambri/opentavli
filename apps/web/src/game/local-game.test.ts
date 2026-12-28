import { DEFAULT_CONFIG, legalTurns, parseTurn, type Dice } from '@opentavli/rules';
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createLocalGame,
  destinations,
  diceUsage,
  type LocalAction,
  type LocalGame,
} from './local-game.ts';
import { restoreGame, serializeGame } from './saved-game.ts';

const play = (game: LocalGame, ...actions: LocalAction[]) => actions.reduce(applyAction, game);
const opening = (dice: Dice): LocalAction => ({ type: 'opening', dice });
const roll = (dice: Dice): LocalAction => ({ type: 'roll', dice });

/** Deterministic play: cycles through dice and always takes the first legal turn. */
function playOut(start: LocalGame, stop: (game: LocalGame) => boolean): LocalGame {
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

const tavli = createLocalGame({ type: 'tavli', target: 3 }, DEFAULT_CONFIG);

describe('a local match', () => {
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

describe('saving', () => {
  it('restores a match in the middle of a turn', () => {
    const game = play(tavli, opening([6, 1]), roll([3, 1]));
    const partial = parseTurn('8/5');
    expect(restoreGame(serializeGame({ game, partial }))).toEqual({ game, partial });
  });

  it('restores a finished match', () => {
    const game = playOut(tavli, (g) => g.phase === 'matchOver');
    expect(restoreGame(serializeGame({ game, partial: [] }))).toEqual({ game, partial: [] });
  });

  it('ignores missing, damaged or illegal saves', () => {
    const game = play(tavli, opening([6, 1]), roll([3, 1]));
    const text = serializeGame({ game, partial: [] });
    expect(restoreGame(null)).toBeNull();
    expect(restoreGame('{')).toBeNull();
    expect(restoreGame(text.replace('"rulesVersion":1', '"rulesVersion":0'))).toBeNull();
    expect(restoreGame(serializeGame({ game, partial: parseTurn('24/18') }))).toBeNull();
  });
});

describe('destinations', () => {
  const game = play(tavli, opening([6, 1]));
  it('offers single and combined moves of one checker', () => {
    const found = destinations(game.state, [3, 1], [], 24);
    expect([...found.keys()].sort((a, b) => a - b)).toEqual([20, 21, 23]);
    expect(found.get(20)).toHaveLength(2);
  });

  it('offers only what is left after the first steps', () => {
    expect([...destinations(game.state, [3, 1], parseTurn('8/5'), 6).keys()]).toEqual([5]);
  });

  it('is empty for a point that cannot move', () => {
    expect(destinations(game.state, [3, 1], [], 20).size).toBe(0);
  });
});

describe('diceUsage', () => {
  it('marks used dice, counting doubles four times', () => {
    expect(diceUsage([3, 1], parseTurn('8/7')).map((d) => d.used)).toEqual([false, true]);
    expect(diceUsage([2, 2], parseTurn('8/6 8/6')).map((d) => d.used)).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });
});
