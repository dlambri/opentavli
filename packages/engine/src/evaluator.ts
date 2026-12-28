import { result } from '@opentavli/rules';
import type { GameState, Player, Variant } from '@opentavli/rules';
import { featuresOf, phaseOf, type Phase } from './features.ts';
import { weights as fevga } from './weights/fevga.ts';
import { weights as plakoto } from './weights/plakoto.ts';
import { weights as portes } from './weights/portes.ts';

/** Judges positions of one variant. */
export interface Evaluator {
  /** Names the evaluator and its version. Shown with every analysis. */
  readonly id: string;
  /**
   * The points that the player to roll wins on average, from -2 to 2. The game must not be over.
   */
  evaluate: (state: GameState) => number;
}

export type Weights = Record<Phase, readonly number[]>;

/** A weighted sum of features, squeezed into the range of possible results. */
export function linearEvaluator(id: string, weights: Weights): Evaluator {
  return {
    id,
    evaluate: (state) => {
      const features = featuresOf(state);
      const chosen = weights[phaseOf(state)];
      let sum = 0;
      for (let i = 0; i < features.length; i++) sum += (features[i] ?? 0) * (chosen[i] ?? 0);
      return 2 * Math.tanh(sum);
    },
  };
}

export const EVALUATORS: Record<Variant, Evaluator> = {
  portes: linearEvaluator('heuristic-portes-1', portes),
  plakoto: linearEvaluator('heuristic-plakoto-1', plakoto),
  fevga: linearEvaluator('heuristic-fevga-1', fevga),
};

/** The value of a position for a player, also when the game is over. */
export function valueFor(evaluator: Evaluator, state: GameState, player: Player): number {
  const end = result(state);
  if (end) {
    if (end.type === 'draw') return 0;
    return end.winner === player ? end.points : -end.points;
  }
  const value = evaluator.evaluate(state);
  return state.turn === player ? value : -value;
}
