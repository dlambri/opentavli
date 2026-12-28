import { validateState } from './board.ts';
import {
  BAR,
  OFF,
  RulesError,
  VARIANTS,
  type GameState,
  type Player,
  type RuleConfig,
  type Variant,
} from './types.ts';

/** The version of the position format, documented in the package README. */
const POSITION_VERSION = '1';

const CODE_A = 'a'.charCodeAt(0);

function encodePoints(points: readonly number[], pinned: readonly number[]): string {
  let text = '';
  let gap = 0;
  for (let point = 24; point >= 1; point--) {
    const count = points[point] ?? 0;
    if (count === 0) {
      gap++;
      continue;
    }
    if (gap > 0) text += String(gap);
    gap = 0;
    text += pinned.includes(point) ? 'A' : String.fromCharCode(CODE_A + count - 1);
  }
  return gap > 0 ? `${text}${gap}` : text;
}

function decodePoints(text: string, bar: number): { points: number[]; pinned: number[] } {
  const points = Array<number>(26).fill(0);
  const pinned: number[] = [];
  let point = 24;
  for (const [token] of text.matchAll(/\d+|./g)) {
    if (/^\d/.test(token)) {
      point -= Number(token);
      continue;
    }
    if (point < 1 || !/^[a-oA]$/.test(token)) throw new RulesError('Invalid position: bad points');
    if (token === 'A') pinned.push(point);
    points[point] = token === 'A' ? 1 : token.charCodeAt(0) - CODE_A + 1;
    point--;
  }
  if (point !== 0) throw new RulesError('Invalid position: each side must describe 24 points');
  points[BAR] = bar;
  points[OFF] = 15 - points.reduce((sum, n) => sum + n, 0);
  return { points, pinned };
}

const encodeConfig = (config: Readonly<RuleConfig>): string =>
  [
    config.allowHitAndRunInHome && 'h',
    config.allowBearOffWhilePinnedInHome && 'b',
    config.afterDraw === 'advance' && 'a',
    config.forbidStartQuadrantPrime && 'q',
    config.forbidPrimeBeforeFullStack && 'p',
  ]
    .filter(Boolean)
    .join('') || '-';

const decodeConfig = (text: string): RuleConfig => ({
  allowHitAndRunInHome: text.includes('h'),
  allowBearOffWhilePinnedInHome: text.includes('b'),
  afterDraw: text.includes('a') ? 'advance' : 'replay',
  forbidStartQuadrantPrime: text.includes('q'),
  forbidPrimeBeforeFullStack: text.includes('p'),
});

export function encode(state: GameState): string {
  const { variant, config, turn, points, pinned } = state;
  return [
    POSITION_VERSION,
    variant,
    encodePoints(points[0], pinned[0]),
    encodePoints(points[1], pinned[1]),
    `${points[0][BAR] ?? 0}-${points[1][BAR] ?? 0}`,
    turn + 1,
    encodeConfig(config),
  ].join('.');
}

/** Reads a position. Every position has one text only, so any other spelling is rejected. */
export function decode(encoded: string): GameState {
  const [version, variant, first, second, bar, turn, config, ...rest] = encoded.split('.');
  const bars = /^(\d+)-(\d+)$/.exec(bar ?? '');
  if (
    version !== POSITION_VERSION ||
    !VARIANTS.includes(variant as Variant) ||
    first === undefined ||
    second === undefined ||
    !bars ||
    !(turn === '1' || turn === '2') ||
    config === undefined ||
    rest.length > 0
  ) {
    throw new RulesError('Invalid position: unknown format');
  }
  const one = decodePoints(first, Number(bars[1]));
  const two = decodePoints(second, Number(bars[2]));
  const state: GameState = {
    variant: variant as Variant,
    config: decodeConfig(config),
    turn: (Number(turn) - 1) as Player,
    points: [one.points, two.points],
    pinned: [one.pinned, two.pinned],
  };
  validateState(state);
  if (encode(state) !== encoded) throw new RulesError('Invalid position: not in standard form');
  return state;
}
