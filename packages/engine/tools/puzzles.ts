/**
 * Looks for positions in which one turn is clearly the best, and writes them for the web client:
 *
 *   node tools/puzzles.ts <variant> [puzzles of each difficulty]
 *
 * The positions come from games of the medium level, which look more like games between people
 * than those of the strongest one. A new list gives the numbers in the IDs to other puzzles, and
 * people's progress refers to them.
 */
import {
  applyTurn,
  DEFAULT_CONFIG,
  encode,
  formatTurn,
  initialState,
  result,
  VARIANTS,
  type Dice,
  type GameState,
  type Turn,
  type Variant,
} from '@opentavli/rules';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chooseTurn } from '../src/levels.ts';
import { Engine } from '../src/search.ts';
import { seededRandom } from './random.ts';

const variant = process.argv[2] as Variant;
if (!VARIANTS.includes(variant)) throw new Error(`Name a variant: ${VARIANTS.join(', ')}`);
const wanted = Number(process.argv[3] ?? 25);

const MIN_CHOICES = 6;
/** By how many points the best turn must win, looking one roll and two rolls ahead. */
const CLEAR = 0.12;
const CLEAR_DEEPER = 0.1;
/** Above this, the game is as good as decided. */
const DECIDED = 1.5;
const PER_GAME = 2;

const engine = new Engine();
await engine.prepare(variant);
const heuristics = new Engine();
const random = seededRandom(2027);
const die = () => Math.floor(random() * 6) + 1;

type Difficulty = 'easy' | 'medium' | 'hard';
const found: Record<Difficulty, { position: string; dice: Dice; solution: string }[]> = {
  easy: [],
  medium: [],
  hard: [],
};

/** The best turn if it is clear, and how hard it is to see. */
function examine(state: GameState, dice: Dice): { steps: Turn; difficulty: Difficulty } | null {
  const ranked = engine.rank(state, dice, { depth: 1, candidates: 8 });
  const [best, second] = ranked;
  if (!best || !second || ranked.length < MIN_CHOICES || Math.abs(best.equity) > DECIDED)
    return null;
  if (best.equity - second.equity < CLEAR) return null;

  // What looks best at once, to the network and to the simpler heuristics.
  const solution = encode(best.state);
  const [quick, next] = engine.rank(state, dice, { depth: 0, candidates: 1 });
  const [simple] = heuristics.rank(state, dice, { depth: 0, candidates: 1 });
  if (!quick || !next || !simple) return null;
  const seen = Number(encode(quick.state) === solution) + Number(encode(simple.state) === solution);
  const difficulty =
    seen === 0 ? 'hard' : seen === 1 || quick.equity - next.equity < CLEAR ? 'medium' : 'easy';
  if (found[difficulty].length >= wanted) return null;

  const deeper = ranked.slice(0, 4).map((turn) => engine.value(turn.state, state.turn, 2));
  const [first = 0, ...others] = deeper;
  return first - Math.max(...others) >= CLEAR_DEEPER ? { steps: best.steps, difficulty } : null;
}

while (Object.values(found).some((list) => list.length < wanted)) {
  let state = initialState(variant, DEFAULT_CONFIG, 0);
  let taken = 0;
  while (!result(state)) {
    const dice: Dice = [die(), die()];
    // Not every turn, so that the puzzles come from many games.
    const puzzle = taken < PER_GAME && random() < 0.2 ? examine(state, dice) : null;
    if (puzzle) {
      taken++;
      found[puzzle.difficulty].push({
        position: encode(state),
        dice,
        solution: formatTurn(state, puzzle.steps),
      });
    }
    state = applyTurn(state, dice, chooseTurn(heuristics, state, dice, 3, random));
  }
  console.log(variant, ...Object.entries(found).map(([name, list]) => `${name} ${list.length}`));
}

const puzzles = Array.from({ length: wanted }, (_, i) =>
  (['easy', 'medium', 'hard'] as const).flatMap((difficulty) => {
    const puzzle = found[difficulty][i];
    return puzzle ? [{ ...puzzle, difficulty }] : [];
  }),
)
  .flat()
  .map((puzzle, i) => ({ id: `${variant}-${i + 1}`, variant, ...puzzle }));
writeFileSync(
  join(import.meta.dirname, `../../../apps/web/src/learn/puzzles/${variant}.ts`),
  `import type { Puzzle } from '../puzzles.ts';

/** Written by packages/engine/tools/puzzles.ts with ${engine.evaluatorId(variant)}. */
export const PUZZLES: readonly Puzzle[] = ${JSON.stringify(puzzles, null, 2)};
`,
);
