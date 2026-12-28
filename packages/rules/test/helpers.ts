import {
  DEFAULT_CONFIG,
  formatTurn,
  legalTurns,
  validateState,
  type Dice,
  type GameState,
  type Player,
  type RuleConfig,
  type Variant,
} from '../src/index.ts';

/** Checkers by point in the owner's coordinates: 25 is the bar. The rest are borne off. */
export type Placement = Partial<Record<number, number>>;

interface Options {
  config?: Partial<RuleConfig>;
  turn?: Player;
  /** Points on which player 0 and player 1 have a pinned checker. */
  pinned?: [number[], number[]];
}

const toCounts = (placement: Placement): number[] => {
  const counts = Array.from({ length: 26 }, (_, point) => placement[point] ?? 0);
  counts[0] = 15 - counts.reduce((sum, n) => sum + n, 0);
  return counts;
};

export function position(
  variant: Variant,
  first: Placement,
  second: Placement,
  { config = {}, turn = 0, pinned = [[], []] }: Options = {},
): GameState {
  const state: GameState = {
    variant,
    config: { ...DEFAULT_CONFIG, ...config },
    turn,
    points: [toCounts(first), toCounts(second)],
    pinned,
  };
  validateState(state);
  return state;
}

/** Every legal turn as sorted text, with the steps of a turn sorted too. */
export const turnTexts = (state: GameState, dice: Dice): string[] =>
  legalTurns(state, dice)
    .map((turn) => formatTurn(state, turn).split(' ').sort().join(' '))
    .sort();

export type Random = () => number;

export function seededRandom(seed: number): Random {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randomInt = (random: Random, n: number): number => Math.floor(random() * n);

export const rollDice = (random: Random): Dice => [
  randomInt(random, 6) + 1,
  randomInt(random, 6) + 1,
];

export function pick<T>(random: Random, items: readonly T[]): T {
  const item = items[randomInt(random, items.length)];
  if (item === undefined) throw new Error('Cannot pick from an empty list');
  return item;
}

export const randomConfig = (random: Random): RuleConfig => ({
  allowHitAndRunInHome: random() < 0.5,
  allowBearOffWhilePinnedInHome: random() < 0.5,
  afterDraw: random() < 0.5 ? 'replay' : 'advance',
  forbidStartQuadrantPrime: random() < 0.5,
  forbidPrimeBeforeFullStack: random() < 0.5,
});
