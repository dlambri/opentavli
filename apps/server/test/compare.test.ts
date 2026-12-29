import { chooseTurn, Engine } from '@opentavli/engine';
import type { LoggedAction } from '@opentavli/protocol';
import {
  applyAction,
  createPlay,
  DEFAULT_CONFIG,
  legalTurns,
  type Dice,
  type MatchFormat,
  type Turn,
} from '@opentavli/rules';
import { describe, expect, it } from 'vitest';
import { compareWithEngine } from '../src/moderation/compare.ts';
import { isSuspicious } from '../src/moderation/signals.ts';

const format: MatchFormat = { type: 'game', variant: 'portes' };

/** White chooses like the engine and always takes 5 seconds. Black takes the first legal turn. */
async function playGame() {
  const engine = new Engine();
  await engine.prepare('portes');
  const actions: { at: number; action: LoggedAction }[] = [];
  let play = createPlay(format, DEFAULT_CONFIG);
  let at = 0;
  let n = 1;
  const dice = (): Dice => {
    n = (n * 48271) % 2147483647;
    return [(n % 6) + 1, (Math.floor(n / 6) % 6) + 1];
  };
  while (play.phase !== 'matchOver') {
    let steps: Turn = [];
    if (play.dice) {
      steps =
        play.state.turn === 0
          ? chooseTurn(engine, play.state, play.dice, 5, () => 0)
          : (legalTurns(play.state, play.dice)[0] ?? []);
      at += play.state.turn === 0 ? 5000 : 1000 * (n % 20);
    }
    const action = play.dice
      ? ({ type: 'turn', steps } as const)
      : ({ type: play.phase === 'opening' ? 'opening' : 'roll', dice: dice() } as const);
    play = applyAction(play, action);
    actions.push({ at, action });
    if (action.type === 'roll' && actions.length % 7 === 0) {
      actions.push({ at: at + 60_000, action: { type: 'resume', pausedMs: 60_000 } });
      at += 60_000;
    }
  }
  return { format, config: DEFAULT_CONFIG, actions };
}

describe('the comparison with the engine', () => {
  it(
    'tells someone who follows the engine from someone who does not',
    { timeout: 60_000 },
    async () => {
      const [white, black] = await compareWithEngine(await playGame());
      expect(white.decisions).toBeGreaterThan(5);
      expect(white.agreed / white.decisions).toBeGreaterThan(0.9);
      expect(white.loss / white.decisions).toBeLessThan(0.01);
      expect(white.seconds / white.turns).toBeCloseTo(5);
      expect(white.squaredSeconds / white.turns).toBeCloseTo(25);
      expect(black.agreed / black.decisions).toBeLessThan(0.6);
    },
  );

  it('is suspicious only with enough matches and decisions', () => {
    const signal = {
      matches: 8,
      decisions: 200,
      agreement: 0.97,
      averageLoss: 0,
      timeVariation: 0.1,
    };
    expect(isSuspicious(signal)).toBe(true);
    expect(isSuspicious({ ...signal, agreement: 0.85 })).toBe(false);
    expect(isSuspicious({ ...signal, matches: 4 })).toBe(false);
    expect(isSuspicious({ ...signal, decisions: 100 })).toBe(false);
  });
});
