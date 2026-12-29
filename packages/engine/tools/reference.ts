/**
 * Prints positions from random games with the inputs of the network, for tools/training/export.py:
 *
 *   node tools/reference.ts <variant> <count>
 */
import {
  DEFAULT_CONFIG,
  encode,
  initialState,
  legalOutcomes,
  result,
  type Dice,
  type GameState,
  type Variant,
} from '@opentavli/rules';
import { inputCount, writeInputs } from '../src/network.ts';
import { seededRandom } from './random.ts';

const variant = process.argv[2] as Variant;
const count = Number(process.argv[3]);
const random = seededRandom(7);
const die = () => Math.floor(random() * 6) + 1;
const positions: { position: string; inputs: number[] }[] = [];
while (positions.length < count) {
  let state: GameState | undefined = initialState(variant, DEFAULT_CONFIG, 0);
  while (state && !result(state)) {
    if (random() < 0.05 && positions.length < count) {
      const inputs = new Float32Array(inputCount(variant));
      writeInputs(state, inputs);
      positions.push({ position: encode(state), inputs: Array.from(inputs) });
    }
    const dice: Dice = [die(), die()];
    const outcomes = legalOutcomes(state, dice);
    state = outcomes[Math.floor(random() * outcomes.length)]?.state;
  }
}
console.log(JSON.stringify(positions));
