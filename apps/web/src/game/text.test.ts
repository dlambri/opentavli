import {
  applyAction,
  createPlay,
  DEFAULT_CONFIG,
  legalTurns,
  VARIANTS,
  type Dice,
  type MatchPlay,
  type Variant,
} from '@opentavli/rules';
import { describe, expect, it } from 'vitest';
import { replayMatch, type ReplayedGame } from './replay.ts';
import { gameFromText, gameToText } from './text.ts';

const formatOf = (variant: Variant) => ({ type: 'game', variant }) as const;

function start(variant: Variant): MatchPlay {
  return applyAction(createPlay(formatOf(variant), DEFAULT_CONFIG), {
    type: 'opening',
    dice: [6, 1],
  });
}

function playTurns(from: MatchPlay, count: number): MatchPlay {
  let game = from;
  for (let i = 0; i < count && game.phase === 'roll'; i++) {
    const dice: Dice = [((i * 5) % 6) + 1, ((i * 7 + Math.floor(i / 6)) % 6) + 1];
    game = applyAction(game, { type: 'roll', dice });
    const [steps = []] = legalTurns(game.state, dice);
    game = applyAction(game, { type: 'turn', steps });
  }
  return game;
}

function replayed({ format, config, actions }: MatchPlay): ReplayedGame {
  const [game] = replayMatch(format, config, actions);
  if (!game) throw new Error('No game was played');
  return game;
}

describe('a game as text', () => {
  it.each(VARIANTS)('comes back as it was: %s', (variant) => {
    const game = replayed(playTurns(start(variant), 2000));
    const copy = gameFromText(gameToText(game));
    expect(game.end.result).not.toBeNull();
    expect(copy.start).toEqual(game.start);
    expect(copy.turns).toEqual(game.turns);
    expect(copy.end.result).toEqual(game.end.result);
    expect(copy.end.match).toMatchObject({ over: true, winner: game.end.match?.winner });
    expect(gameToText(copy)).toBe(gameToText(game));
  });

  it('keeps how a game ended', () => {
    const begun = playTurns(start('fevga'), 5);
    const resigned = replayed(applyAction(begun, { type: 'resign', player: 1, points: 2 }));
    expect(gameFromText(gameToText(resigned)).end).toMatchObject({
      phase: 'matchOver',
      endedBy: 'resignation',
      result: { winner: 0, points: 2 },
    });
    const late = replayed(applyAction(begun, { type: 'timeout', player: 0 }));
    expect(gameFromText(gameToText(late)).end).toMatchObject({
      endedBy: 'timeout',
      match: { winner: 1 },
    });
    const open = gameFromText(gameToText(replayed(begun)));
    expect(open.turns).toHaveLength(5);
    expect(open.end).toMatchObject({ phase: 'roll', result: null });
  });

  it('refuses anything that is not a legal game', () => {
    const text = gameToText(replayed(playTurns(start('portes'), 3)));
    for (const wrong of ['', '[', 'hello', text.replace(/^1\. .*$/m, '1. 31: 24/1')]) {
      expect(() => gameFromText(wrong)).toThrow();
    }
  });
});
