/**
 * Plays games of one evaluator against itself for tools/training, which must not know the rules:
 *
 *   node tools/self-play.ts <variant> <games> <seed> <network file or "heuristic"> <output>
 *
 * The output holds one row per position, as 32-bit little-endian numbers: the inputs of the
 * network, then the probabilities of the results that it should have given.
 */
import {
  applyTurn,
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
import { closeSync, openSync, readFileSync, writeSync } from 'node:fs';
import { EVALUATORS, valueFor } from '../src/evaluator.ts';
import {
  inputCount,
  openNetwork,
  OUTCOME_POINTS,
  OUTCOMES,
  writeInputs,
  type NetworkFile,
} from '../src/network.ts';
import { seededRandom } from './random.ts';

const [variantName = '', gamesText = '', seedText = '', source = '', output = ''] =
  process.argv.slice(2);
const variant = variantName as Variant;
if (!VARIANTS.includes(variant)) throw new Error(`Name a variant: ${VARIANTS.join(', ')}`);
/** How much the result of the game counts, compared with the network's later estimates. */
const LAMBDA = Number(process.env['LAMBDA'] ?? 0.7);
const MAX_TURNS = 1000;
/** Up to this many turns at the start are random, for positions that good play never reaches. */
const RANDOM_TURNS = 12;

const random = seededRandom(Number(seedText));
const network =
  source === 'heuristic'
    ? null
    : openNetwork(JSON.parse(readFileSync(source, 'utf8')) as NetworkFile);
const evaluator = network ?? EVALUATORS[variant];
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

const inputs = inputCount(variant);
const width = inputs + OUTCOMES;
const file = openSync(output, 'w');

/** The positions of one game and how it ended, for the player who would roll next. */
function play(): { states: GameState[]; final: number[] } {
  let state = initialState(variant, config(), 0);
  const wild = random() < 0.5 ? Math.floor(random() * RANDOM_TURNS) : 0;
  const states: GameState[] = [];
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    if (turn >= wild) states.push(state);
    const dice: Dice = [die(), die()];
    const outcomes = legalOutcomes(state, dice);
    let best: GameState | undefined;
    if (turn < wild) best = outcomes[Math.floor(random() * outcomes.length)]?.state;
    else {
      let bestValue = -Infinity;
      for (const outcome of outcomes) {
        const value = valueFor(evaluator, outcome.state, state.turn);
        if (value > bestValue) [best, bestValue] = [outcome.state, value];
      }
    }
    best ??= applyTurn(state, dice, []);
    const end = result(best);
    if (end) {
      const next = state.turn === 0 ? 1 : 0;
      const points = end.type === 'draw' ? 0 : end.winner === next ? end.points : -end.points;
      return { states, final: OUTCOME_POINTS.map((p) => Number(p === points)) };
    }
    state = best;
  }
  throw new Error('The game does not end');
}

for (let game = 0; game < Number(gamesText); game++) {
  const { states, final } = play();
  const rows = new Float32Array(states.length * width);
  let target = final;
  for (let i = states.length - 1; i >= 0; i--) {
    const state = states[i];
    if (!state) continue;
    // What is good for one player is bad for the other, so the list turns around with each turn.
    const row = rows.subarray(i * width, (i + 1) * width);
    const own = target.toReversed();
    writeInputs(state, row.subarray(0, inputs));
    row.set(own, inputs);
    const estimate = network ? Array.from(network.outcomes(state)) : own;
    target = own.map((chance, k) => LAMBDA * chance + (1 - LAMBDA) * (estimate[k] ?? 0));
  }
  writeSync(file, new Uint8Array(rows.buffer));
}
closeSync(file);
