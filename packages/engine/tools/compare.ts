/**
 * Lets a network play against the heuristics, with duplicate dice:
 *
 *   node tools/compare.ts <network file> [level 4 or 5] [pairs of games] [seed]
 */
import { readFileSync } from 'node:fs';
import { chooseTurn, type Level } from '../src/levels.ts';
import { openNetwork, type NetworkFile } from '../src/network.ts';
import { Engine } from '../src/search.ts';
import { duel, type Bot } from './duel.ts';

const [path = '', level = '4', pairs = '500', seed = '1'] = process.argv.slice(2);
const network = openNetwork(JSON.parse(readFileSync(path, 'utf8')) as NetworkFile);
const { variant } = network;
const bot =
  (engine: Engine): Bot =>
  (state, dice, random) =>
    chooseTurn(engine, state, dice, Number(level) as Level, random);

const { games, wins, draws, points, error } = duel(
  variant,
  bot(new Engine({ [variant]: network })),
  bot(new Engine()),
  Number(pairs),
  Number(seed),
);
console.log(
  `${network.id} against the heuristics at level ${level}: won ${((100 * wins) / games).toFixed(1)}%, ` +
    `drew ${draws} of ${games}, ${points.toFixed(3)} ± ${(2 * error).toFixed(3)} points per game`,
);
