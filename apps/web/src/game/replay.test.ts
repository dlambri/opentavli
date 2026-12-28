import {
  applyAction,
  createPlay,
  DEFAULT_CONFIG,
  encode,
  initialState,
  legalTurns,
  type Dice,
  type MatchFormat,
  type MatchPlay,
} from '@opentavli/rules';
import { describe, expect, it } from 'vitest';
import { replayMatch } from './replay.ts';

const format: MatchFormat = { type: 'tavli', target: 3 };

function playTurns(start: MatchPlay, count: number): MatchPlay {
  let game = start;
  for (let i = 0; i < count && game.phase === 'roll'; i++) {
    const dice: Dice = [((i * 5) % 6) + 1, ((i * 7 + Math.floor(i / 6)) % 6) + 1];
    game = applyAction(game, { type: 'roll', dice });
    const [steps = []] = legalTurns(game.state, dice);
    game = applyAction(game, { type: 'turn', steps });
  }
  return game;
}

describe('replayMatch', () => {
  it('splits a match into games with their turns and ends', () => {
    let game = createPlay(format, DEFAULT_CONFIG);
    game = applyAction(game, { type: 'opening', dice: [4, 4] });
    game = applyAction(game, { type: 'opening', dice: [2, 5] });
    game = playTurns(game, 3);
    game = applyAction(game, { type: 'resign', player: 0, points: 2 });
    game = applyAction(game, { type: 'next' });
    game = playTurns(game, 2);
    game = applyAction(game, { type: 'resign', player: 1, points: 2 });
    game = applyAction(game, { type: 'next' });
    // The third game ends before its first roll.
    game = applyAction(game, { type: 'resignMatch', player: 1 });

    const games = replayMatch(format, DEFAULT_CONFIG, game.actions);
    expect(games.map(({ start }) => start.variant)).toEqual(['portes', 'plakoto', 'fevga']);
    expect(games.map(({ turns }) => turns.length)).toEqual([3, 2, 0]);
    expect(games.map(({ end }) => end.match?.scores)).toEqual([
      [0, 2],
      [2, 2],
      [2, 2],
    ]);
    expect(encode(games[0]?.start ?? game.state)).toBe(
      encode(initialState('portes', DEFAULT_CONFIG, 1)),
    );
    expect(games[2]?.end).toEqual(game);
  });

  it('has no games when nothing was played, and rejects illegal actions', () => {
    expect(replayMatch(format, DEFAULT_CONFIG, [])).toEqual([]);
    expect(() => replayMatch(format, DEFAULT_CONFIG, [{ type: 'next' }])).toThrow();
  });
});
