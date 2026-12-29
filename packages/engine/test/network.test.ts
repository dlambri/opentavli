import { DEFAULT_CONFIG, decode, initialState, VARIANTS, type Variant } from '@opentavli/rules';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EVALUATORS } from '../src/index.ts';
import { loadEvaluator, NETWORKS } from '../src/load.ts';
import {
  inputCount,
  openNetwork,
  OUTCOMES,
  writeInputs,
  type NetworkFile,
} from '../src/network.ts';

/** A network without hidden layers, with these numbers. */
function makeNetwork(variant: Variant, set: (numbers: Int16Array) => void): NetworkFile {
  const inputs = inputCount(variant);
  const numbers = new Int16Array(inputs * OUTCOMES + OUTCOMES);
  set(numbers);
  const bytes = Buffer.from(numbers.buffer);
  return {
    format: 1,
    id: 'test',
    variant,
    layers: [inputs, OUTCOMES],
    activation: 'relu',
    scales: [0.5],
    checksum: createHash('sha256').update(bytes).digest('hex'),
    weights: bytes.toString('base64'),
  };
}
const start = initialState('portes', DEFAULT_CONFIG, 0);

describe('openNetwork', () => {
  it('turns its outputs into probabilities and points', () => {
    const equal = openNetwork(makeNetwork('portes', () => undefined));
    expect(Array.from(equal.outcomes(start))).toEqual(Array(OUTCOMES).fill(Math.fround(0.2)));
    expect(equal.evaluate(start)).toBeCloseTo(0);
    // The first output, a double win, gets a constant of 20 * 0.5.
    const sure = openNetwork(makeNetwork('portes', (n) => (n[n.length - OUTCOMES] = 20)));
    expect(sure.evaluate(start)).toBeCloseTo(2, 3);
  });

  it('reads the weights of the first unit first', () => {
    // The player to roll has checkers on 6, which are the inputs 20 to 23.
    const network = openNetwork(makeNetwork('portes', (n) => (n[20] = 2)));
    const [first = 0, second = 0] = network.outcomes(start);
    expect(first / second).toBeCloseTo(Math.E, 4);
  });

  it('refuses a file that is damaged or made for other inputs', () => {
    const file = makeNetwork('portes', () => undefined);
    expect(() => openNetwork({ ...file, checksum: '00' })).toThrow('damaged');
    expect(() => openNetwork({ ...file, layers: [3, OUTCOMES] })).toThrow('does not fit');
    expect(() => openNetwork({ ...file, variant: 'plakoto' })).toThrow('does not fit');
    expect(() => openNetwork({ ...file, format: 2 as 1 })).toThrow('Unknown format');
  });
});

describe('writeInputs', () => {
  it.each(VARIANTS)('sees the same for both players in %s', (variant) => {
    const [white, black] = ([0, 1] as const).map((turn) => {
      const inputs = new Float32Array(inputCount(variant));
      writeInputs(initialState(variant, DEFAULT_CONFIG, turn), inputs);
      return Array.from(inputs);
    });
    expect(white).toEqual(black);
  });
});

describe('loadEvaluator', () => {
  it('falls back to the heuristics when a network cannot be used', async () => {
    const file = makeNetwork('portes', () => undefined);
    const load = (network: NetworkFile) => () => Promise.resolve({ network });
    expect((await loadEvaluator('portes', load(file))).id).toBe('test');
    for (const broken of [
      () => Promise.reject(new Error('offline')),
      load({ ...file, checksum: '00' }),
      load(makeNetwork('fevga', () => undefined)),
    ]) {
      expect(await loadEvaluator('portes', broken)).toBe(EVALUATORS.portes);
    }
  });
});

interface Reference {
  id: string;
  positions: { position: string; outcomes: number[]; points: number }[];
}

describe('the networks', () => {
  const shipped = VARIANTS.filter((variant) => NETWORKS[variant]);

  it.each(shipped)('%s gives the same values as PyTorch', async (variant) => {
    const { network: file } = (await NETWORKS[variant]?.()) ?? {};
    if (!file) throw new Error('No network');
    const network = openNetwork(file);
    const path = new URL(`reference.${variant}.json`, import.meta.url);
    const reference = JSON.parse(readFileSync(path, 'utf8')) as Reference;
    expect(network.id).toBe(reference.id);
    expect(reference.positions.length).toBeGreaterThanOrEqual(40);
    for (const { position, outcomes, points } of reference.positions) {
      const state = decode(position);
      const own = Array.from(network.outcomes(state));
      outcomes.forEach((chance, i) => {
        expect(own[i]).toBeCloseTo(chance, 4);
      });
      expect(network.evaluate(state)).toBeCloseTo(points, 3);
    }
  });

  it('has no reference values without a network', () => {
    for (const variant of VARIANTS) {
      const path = new URL(`reference.${variant}.json`, import.meta.url);
      expect(existsSync(path)).toBe(shipped.includes(variant));
    }
  });
});
