import { BAR, OFF, otherPlayer, START } from '@opentavli/rules';
import type { GameState, Player, Variant } from '@opentavli/rules';
import { sha256 } from '@noble/hashes/sha2.js';
import type { Evaluator } from './evaluator.ts';
import { FEATURES, featuresOf } from './features.ts';

/**
 * A small feed-forward network, trained in tools/training. It estimates how likely each result
 * is, seen from the player to roll.
 */
export interface NetworkFile {
  /** Raised when the meaning of the inputs or of the numbers changes. */
  format: 1;
  id: string;
  variant: Variant;
  /** The size of every layer, from the inputs to the outputs. */
  layers: readonly number[];
  /** Hidden layers use max(0, x), and the outputs are made into probabilities with softmax. */
  activation: 'relu';
  /** For each layer, what its whole numbers are multiplied by. */
  scales: readonly number[];
  /** SHA-256 of the weights, in hexadecimal. */
  checksum: string;
  /**
   * Base64 of 16-bit little-endian whole numbers. For each layer: the weights of the first unit for
   * all inputs, then of the next unit, and at the end the constants of all units.
   */
  weights: string;
}

/** What each output stands for, in points for the player to roll. */
export const OUTCOME_POINTS = [2, 1, 0, -1, -2] as const;
export const OUTCOMES = OUTCOME_POINTS.length;

/** Each point has four inputs per player: a first, second and third checker, and the rest. */
const POINT_INPUTS = START * 4;
const HOUSE_RULES = 4;
const sideInputs = (variant: Variant): number =>
  POINT_INPUTS + 2 + (variant === 'plakoto' ? START : 0);

/** The number of inputs: both sides, the house rules, and the features of the heuristics. */
export const inputCount = (variant: Variant): number =>
  2 * sideInputs(variant) + HOUSE_RULES + FEATURES[variant].length;

function writeSide(state: GameState, player: Player, inputs: Float32Array, start: number): number {
  const points = state.points[player];
  for (let p = 1; p <= START; p++) {
    const n = points[p] ?? 0;
    if (n === 0) continue;
    const at = start + (p - 1) * 4;
    inputs[at] = 1;
    if (n > 1) inputs[at + 1] = 1;
    if (n > 2) inputs[at + 2] = 1;
    if (n > 3) inputs[at + 3] = (n - 3) / 4;
  }
  let next = start + POINT_INPUTS;
  inputs[next++] = (points[BAR] ?? 0) / 2;
  inputs[next++] = (points[OFF] ?? 0) / 15;
  if (state.variant === 'plakoto') {
    for (const p of state.pinned[player]) inputs[next + p - 1] = 1;
    next += START;
  }
  return next;
}

/** Fills `inputs` with what the network sees: the player to roll first, then the opponent. */
export function writeInputs(state: GameState, inputs: Float32Array): void {
  inputs.fill(0);
  const { config, turn } = state;
  let next = writeSide(state, turn, inputs, 0);
  next = writeSide(state, otherPlayer(turn), inputs, next);
  inputs[next++] = Number(config.allowHitAndRunInHome);
  inputs[next++] = Number(config.allowBearOffWhilePinnedInHome);
  inputs[next++] = Number(config.forbidStartQuadrantPrime);
  inputs[next++] = Number(config.forbidPrimeBeforeFullStack);
  inputs.set(featuresOf(state), next);
}

interface Layer {
  inputs: number;
  outputs: number;
  /** By input first, so that inputs of 0, which are most of them, can be skipped. */
  weights: Float32Array;
  constants: Float32Array;
}

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

function readLayers(file: NetworkFile): Layer[] {
  const { layers: sizes, scales } = file;
  const text = atob(file.weights);
  const bytes = Uint8Array.from(text, (character) => character.charCodeAt(0));
  if (toHex(sha256(bytes)) !== file.checksum) throw new Error('The network file is damaged');
  const view = new DataView(bytes.buffer);
  let offset = 0;
  const next = (scale: number): number => {
    const value = view.getInt16(offset, true) * scale;
    offset += 2;
    return value;
  };
  const layers = sizes.slice(1).map((outputs, i): Layer => {
    const inputs = sizes[i] ?? 0;
    const scale = scales[i] ?? 0;
    const weights = new Float32Array(inputs * outputs);
    for (let to = 0; to < outputs; to++) {
      for (let from = 0; from < inputs; from++) weights[from * outputs + to] = next(scale);
    }
    return {
      inputs,
      outputs,
      weights,
      constants: Float32Array.from({ length: outputs }, () => next(scale)),
    };
  });
  if (offset !== bytes.length) throw new Error('The network file has the wrong size');
  return layers;
}

function applyLayer(layer: Layer, inputs: Float32Array, outputs: Float32Array): void {
  const { weights, constants, outputs: width } = layer;
  outputs.set(constants);
  for (let from = 0; from < inputs.length; from++) {
    const x = inputs[from] ?? 0;
    if (x === 0) continue;
    const row = from * width;
    for (let to = 0; to < width; to++) {
      outputs[to] = (outputs[to] ?? 0) + x * (weights[row + to] ?? 0);
    }
  }
}

export interface Network extends Evaluator {
  readonly variant: Variant;
  /** The probabilities of the results in `OUTCOME_POINTS`. The list is reused by the next call. */
  outcomes: (state: GameState) => Float32Array;
}

/** Reads a network and checks that it is complete and made for this version of the inputs. */
export function openNetwork(file: NetworkFile): Network {
  const { variant, layers: sizes } = file;
  // The file can be older or newer than this code.
  if ((file.format as number) !== 1) throw new Error('Unknown format of the network file');
  if (sizes[0] !== inputCount(variant) || sizes.at(-1) !== OUTCOMES) {
    throw new Error('The network does not fit the inputs of this version');
  }
  const layers = readLayers(file);
  const values = sizes.map((size) => new Float32Array(size));
  const first = values[0] ?? new Float32Array();
  const last = values.at(-1) ?? new Float32Array();

  const outcomes = (state: GameState): Float32Array => {
    writeInputs(state, first);
    for (let i = 0; i < layers.length; i++) {
      const layer = layers[i];
      const to = values[i + 1];
      if (!layer || !to) break;
      applyLayer(layer, values[i] ?? first, to);
      if (to === last) break;
      for (let unit = 0; unit < to.length; unit++) if ((to[unit] ?? 0) < 0) to[unit] = 0;
    }
    let highest = -Infinity;
    for (let i = 0; i < OUTCOMES; i++) highest = Math.max(highest, last[i] ?? 0);
    let sum = 0;
    for (let i = 0; i < OUTCOMES; i++) sum += last[i] = Math.exp((last[i] ?? 0) - highest);
    for (let i = 0; i < OUTCOMES; i++) last[i] = (last[i] ?? 0) / sum;
    return last;
  };

  return {
    id: file.id,
    variant,
    outcomes,
    evaluate: (state) => {
      const chances = outcomes(state);
      let points = 0;
      for (let i = 0; i < OUTCOMES; i++) points += (chances[i] ?? 0) * (OUTCOME_POINTS[i] ?? 0);
      return points;
    },
  };
}
