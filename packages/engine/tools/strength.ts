/**
 * Measures the bots against each other and against random play:
 *
 *   pnpm --filter @opentavli/engine strength <variant> [pairs of games]
 */
import { VARIANTS, type Variant } from '@opentavli/rules';
import { chooseTurn, type Level } from '../src/levels.ts';
import { Engine } from '../src/search.ts';
import { duel, randomBot, type Bot } from './duel.ts';

const variant = process.argv[2] as Variant;
if (!VARIANTS.includes(variant)) throw new Error(`Name a variant: ${VARIANTS.join(', ')}`);
const pairs = Number(process.argv[3] ?? 500);
const engine = new Engine();
await engine.prepare(variant);
const bot =
  (level: Level): Bot =>
  (state, dice, random) =>
    chooseTurn(engine, state, dice, level, random);

const show = (name: string, a: Bot, b: Bot, count: number) => {
  const start = performance.now();
  const { games, wins, draws, points, error } = duel(variant, a, b, count, 1);
  const seconds = Math.round((performance.now() - start) / 1000);
  console.log(
    `${variant} ${name}: won ${((100 * wins) / games).toFixed(1)}%, drew ${draws} of ${games}, ` +
      `${points.toFixed(3)} ± ${(2 * error).toFixed(3)} points per game, ${seconds} s`,
  );
};
for (const level of [1, 2, 3, 4] as const) {
  show(`level ${level + 1} against ${level}`, bot((level + 1) as Level), bot(level), pairs);
}
show('level 1 against random', bot(1), randomBot, pairs);
show('level 4 against random', bot(4), randomBot, pairs);
show('level 5 against random', bot(5), randomBot, pairs);
