import { expect } from 'vitest';
import {
  applyTurn,
  decode,
  DEFAULT_CONFIG,
  encode,
  exportGame,
  importGame,
  initialState,
  legalTurns,
  result,
  validateState,
  type GameRecord,
  type Variant,
} from '../src/index.ts';
import { pick, randomConfig, rollDice, seededRandom } from './helpers.ts';

/** Far beyond any normal game, so reaching it means that play is stuck. */
const MAX_TURNS = 5000;

/**
 * Plays complete random games, half with the default config. validateState checks after every
 * turn that each player has 15 checkers and that no point is illegally shared.
 */
export function playRandomGames(variant: Variant, games: number, seed: number): void {
  const random = seededRandom(seed);
  for (let game = 0; game < games; game++) {
    const config = game % 2 === 0 ? DEFAULT_CONFIG : randomConfig(random);
    const start = initialState(variant, config, random() < 0.5 ? 0 : 1);
    const turns: GameRecord['turns'] = [];
    let state = start;
    while (!result(state)) {
      if (turns.length >= MAX_TURNS) throw new Error(`Endless game at ${encode(state)}`);
      const dice = rollDice(random);
      const steps = pick(random, legalTurns(state, dice));
      const next = applyTurn(state, dice, steps);
      validateState(next);
      if (!result(next) && next.turn === state.turn) throw new Error('The turn did not pass');
      turns.push({ dice, steps });
      state = next;
    }
    if (game % 20 === 0) {
      expect(decode(encode(state))).toEqual(state);
      const record: GameRecord = { start, turns, termination: { type: 'normal' } };
      expect(importGame(exportGame(record))).toEqual(record);
    }
  }
}
