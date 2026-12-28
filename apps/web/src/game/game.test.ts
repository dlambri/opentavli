import {
  applyAction,
  createPlay,
  DEFAULT_CONFIG,
  legalTurns,
  parseTurn,
  type Dice,
  type MatchPlay,
  type PlayAction,
} from '@opentavli/rules';
import { describe, expect, it } from 'vitest';
import { destinations, diceUsage } from './moves.ts';
import { restoreGame, serializeGame } from './saved-game.ts';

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
