import { applyTurn, initialState, legalTurns, result, DEFAULT_CONFIG } from '@opentavli/rules';
import type { Dice, GameState, Player, Turn, Variant } from '@opentavli/rules';
import { seededRandom, type Random } from './random.ts';

export type Bot = (state: GameState, dice: Dice, random: Random) => Turn;

export const randomBot: Bot = (state, dice, random) => {
  const turns = legalTurns(state, dice);
  return turns[Math.floor(random() * turns.length)] ?? [];
};

/** The points that player 0 wins in one game. The seed decides the dice alone. */
function playGame(variant: Variant, bots: readonly [Bot, Bot], starter: Player, seed: number) {
  const rolls = seededRandom(seed);
  const choices = seededRandom(seed ^ 0x5bd1e995);
  const die = () => Math.floor(rolls() * 6) + 1;
  let state = initialState(variant, DEFAULT_CONFIG, starter);
  for (let turn = 0; turn < 5000; turn++) {
    const dice: Dice = [die(), die()];
    state = applyTurn(state, dice, bots[state.turn](state, dice, choices));
    const end = result(state);
    if (end) return end.type === 'draw' ? 0 : end.winner === 0 ? end.points : -end.points;
  }
  throw new Error('The game does not end');
}

export interface DuelResult {
  games: number;
  /** Games won by the first bot, and drawn games. */
  wins: number;
  draws: number;
  /** Points per game for the first bot. */
  points: number;
  /** The standard error of `points`, from the pairs of games with the same dice. */
  error: number;
}

/** Every roll sequence is played twice with the seats changed, which takes out much of the luck. */
export function duel(variant: Variant, a: Bot, b: Bot, pairs: number, seed: number): DuelResult {
  let wins = 0;
  let draws = 0;
  const sums: number[] = [];
  for (let i = 0; i < pairs; i++) {
    const scores = [
      playGame(variant, [a, b], 0, seed + i),
      -playGame(variant, [b, a], 0, seed + i),
    ];
    for (const score of scores) {
      if (score > 0) wins++;
      if (score === 0) draws++;
    }
    sums.push(scores.reduce((sum, score) => sum + score, 0) / 2);
  }
  const points = sums.reduce((sum, x) => sum + x, 0) / pairs;
  const variance = sums.reduce((sum, x) => sum + (x - points) ** 2, 0) / Math.max(pairs - 1, 1);
  return { games: pairs * 2, wins, draws, points, error: Math.sqrt(variance / pairs) };
}
