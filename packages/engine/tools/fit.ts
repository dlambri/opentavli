/**
 * Fits the weights of the heuristic evaluators by self-play and writes src/weights:
 *
 *   pnpm --filter @opentavli/engine fit <variant> [games]
 *
 * Both sides play the turn that the current weights like best, and TD(lambda) moves the value of
 * each position towards the values that followed and the result.
 */
import {
  DEFAULT_CONFIG,
  initialState,
  legalOutcomes,
  result,
  VARIANTS,
  type Dice,
  type GameState,
  type RuleConfig,
  type Variant,
} from '@opentavli/rules';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FEATURES, featuresOf, phaseOf } from '../src/features.ts';
import { linearEvaluator, valueFor } from '../src/evaluator.ts';
import { seededRandom } from './random.ts';

const LAMBDA = 0.7;
const LEARNING_RATE = Number(process.env['RATE'] ?? 0.02);
const MAX_TURNS = 1000;
const variant = process.argv[2] as Variant;
if (!VARIANTS.includes(variant)) throw new Error(`Name a variant: ${VARIANTS.join(', ')}`);
const games = Number(process.argv[3] ?? 20_000);
const random = seededRandom(2026);
const die = () => Math.floor(random() * 6) + 1;

/** One game in five uses random house rules. */
const config = (): RuleConfig =>
  random() < 0.8
    ? DEFAULT_CONFIG
    : {
        allowHitAndRunInHome: random() < 0.5,
        allowBearOffWhilePinnedInHome: random() < 0.5,
        afterDraw: 'replay',
        forbidStartQuadrantPrime: random() < 0.5,
        forbidPrimeBeforeFullStack: random() < 0.5,
      };

function fit() {
  const size = FEATURES[variant].length;
  const weights = { contact: Array<number>(size).fill(0), race: Array<number>(size).fill(0) };
  // The average over the last half of the games is steadier than the last weights.
  const sums = { contact: Array<number>(size).fill(0), race: Array<number>(size).fill(0) };
  let summed = 0;
  // Without any knowledge a game can last very long, so start from "being ahead is good".
  weights.contact[1] = weights.race[1] = 0.5;
  const evaluator = linearEvaluator('fit', weights);

  for (let game = 0; game < games; game++) {
    const rate = LEARNING_RATE * (1 - 0.95 * (game / games));
    let state: GameState = initialState(variant, config(), 0);
    const trace = { contact: Array<number>(size).fill(0), race: Array<number>(size).fill(0) };
    for (let turn = 0; turn < MAX_TURNS; turn++) {
      const phase = phaseOf(state);
      const features = featuresOf(state);
      const sign = state.turn === 0 ? 1 : -1;
      const raw = features.reduce((sum, x, i) => sum + x * (weights[phase][i] ?? 0), 0);
      const value = Math.tanh(raw);
      for (const name of ['contact', 'race'] as const) {
        for (let i = 0; i < size; i++) trace[name][i] = (trace[name][i] ?? 0) * LAMBDA;
      }
      features.forEach((x, i) => {
        trace[phase][i] = (trace[phase][i] ?? 0) + sign * (1 - value * value) * x;
      });

      const dice: Dice = [die(), die()];
      let best: GameState | null = null;
      let bestValue = -Infinity;
      for (const outcome of legalOutcomes(state, dice)) {
        const v = valueFor(evaluator, outcome.state, state.turn);
        if (v > bestValue) [best, bestValue] = [outcome.state, v];
      }
      if (!best) throw new Error('No outcome');
      const target = (sign * bestValue) / 2;
      const error = target - sign * value;
      for (const name of ['contact', 'race'] as const) {
        for (let i = 0; i < size; i++) {
          weights[name][i] = (weights[name][i] ?? 0) + rate * error * (trace[name][i] ?? 0);
        }
      }
      if (result(best)) break;
      state = best;
    }
    if (game >= games / 2) {
      summed++;
      for (const name of ['contact', 'race'] as const) {
        for (let i = 0; i < size; i++) {
          sums[name][i] = (sums[name][i] ?? 0) + (weights[name][i] ?? 0);
        }
      }
    }
  }
  const average = (list: number[]) => list.map((sum) => Number((sum / summed).toFixed(4)));
  return { contact: average(sums.contact), race: average(sums.race) };
}

const start = performance.now();
const fitted = fit();
console.log(`${variant}: ${games} games in ${Math.round((performance.now() - start) / 1000)} s`);
FEATURES[variant].forEach((name, i) => {
  console.log(`  ${name.padEnd(16)} ${fitted.contact[i] ?? 0} ${fitted.race[i] ?? 0}`);
});
writeFileSync(
  join(import.meta.dirname, `../src/weights/${variant}.ts`),
  `import type { Weights } from '../evaluator.ts';

/** Written by tools/fit.ts after ${games} games. The order is \`FEATURES\` in features.ts. */
export const weights: Weights = {
  contact: [${fitted.contact.join(', ')}],
  race: [${fitted.race.join(', ')}],
};
`,
);
