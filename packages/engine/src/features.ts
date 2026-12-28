import { BAR, OFF, opponentPoint, otherPlayer, START } from '@opentavli/rules';
import type { GameState, Player, Variant } from '@opentavli/rules';

/**
 * What the heuristic evaluators see in a position. Every feature but `toRoll` is the difference
 * between the player to roll and the opponent, so that both are judged alike.
 */
const COMMON = [
  /** Always 1: the value of having the roll. */
  'toRoll',
  /** The lead in the race, compared with what luck can still change. */
  'raceLead',
  'pips',
  'borneOff',
  /** The danger of losing 2 points because no checker is borne off in time. */
  'doubleDanger',
  /** Checkers deep in the home board, which waste pips. */
  'deepCheckers',
  /** Checkers above the third on a point. */
  'stacked',
  'outsideHome',
  /** Rolls that the opponent's points take away. */
  'blockedDice',
  'longestPrime',
  /** Checkers with several opposing points directly ahead. */
  'trapped',
  'homePoints',
] as const;

const SPECIAL = {
  portes: ['onBar', 'barAgainstHome', 'blotRisk', 'anchors'],
  plakoto: ['pinned', 'pinnedDepth', 'pinRisk', 'manaRisk', 'onStart'],
  fevga: ['runnerHome', 'onStart', 'pointsHeld'],
} as const;

export const FEATURES: Record<Variant, readonly string[]> = {
  portes: [...COMMON, ...SPECIAL.portes],
  plakoto: [...COMMON, ...SPECIAL.plakoto],
  fevga: [...COMMON, ...SPECIAL.fevga],
};

export type Phase = 'contact' | 'race';

const oppositeOf = (variant: Variant): Uint8Array =>
  Uint8Array.from({ length: 26 }, (_, p) => (p >= 1 && p <= START ? opponentPoint(variant, p) : 0));
const OPPOSITE: Record<Variant, Uint8Array> = {
  portes: oppositeOf('portes'),
  plakoto: oppositeOf('plakoto'),
  fevga: oppositeOf('fevga'),
};

/** The chance that one checker hits exactly this far away, without blocked points in between. */
const SHOTS = [0, 11, 12, 14, 15, 15, 17, 6, 6, 5, 3, 2, 3, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 0, 1].map(
  (rolls) => rolls / 36,
);
const PIPS_PER_ROLL = 49 / 6;

const at = (points: ArrayLike<number>, p: number): number => points[p] ?? 0;
const between = (x: number, low: number, high: number): number => Math.min(high, Math.max(low, x));

/**
 * One player's view of a position. The search judges thousands of positions for every turn, so the
 * two views below are filled again and again instead of being created.
 */
class Side {
  own: readonly number[] = [];
  pinned: readonly number[] = [];
  /** The opponent's checkers by this side's own points. */
  readonly opposing = new Uint8Array(26);
  /** Which of this side's own points are closed to it. */
  readonly closed = new Uint8Array(26);
  pips = 0;

  read(state: GameState, player: Player): void {
    const { variant } = state;
    const theirs = state.points[otherPlayer(player)];
    const opposite = OPPOSITE[variant];
    const own = state.points[player];
    this.own = own;
    this.pinned = state.pinned[player];
    let pips = 25 * at(own, BAR);
    for (let p = 1; p <= START; p++) {
      pips += p * at(own, p);
      const count = at(theirs, at(opposite, p));
      this.opposing[p] = count;
      const shut =
        variant === 'fevga'
          ? count > 0
          : count > 1 || (count === 1 && variant === 'plakoto' && this.pinned.includes(p));
      this.closed[p] = shut ? 1 : 0;
    }
    this.pips = pips;
  }
}

/** Whether a player still has opposing checkers ahead. */
function meets(state: GameState, player: Player): boolean {
  const own = state.points[player];
  const theirs = state.points[otherPlayer(player)];
  const opposite = OPPOSITE[state.variant];
  let ahead = false;
  for (let p = START; p >= 1; p--) {
    if (ahead && at(theirs, at(opposite, p)) > 0) return true;
    ahead ||= at(own, p) > 0;
  }
  return false;
}

/** Whether the players can still get in each other's way. */
export const phaseOf = (state: GameState): Phase =>
  at(state.points[0], BAR) > 0 || at(state.points[1], BAR) > 0 || meets(state, 0) || meets(state, 1)
    ? 'contact'
    : 'race';

/** How likely this side is to lose double: its way to the first checker off against the race. */
function doubleDanger(side: Side, other: Side): number {
  if (at(side.own, OFF) > 0) return 0;
  let need = 1;
  for (let p = 7; p <= BAR; p++) need += at(side.own, p) * (p - 6);
  const left = 15 - at(other.own, OFF);
  const turnsLeft = Math.max(other.pips / PIPS_PER_ROLL, left / 2.3);
  return 1 / (1 + Math.exp((turnsLeft - need / PIPS_PER_ROLL) * 0.8));
}

/**
 * The chance that the opponent reaches a lone checker. The opponent moves the other way, from lower
 * points of this side, or from the bar, which is then at 0.
 */
function risk(side: Side, point: number, onBar: number): number {
  let safe = onBar > 0 ? 1 - at(SHOTS, point) : 1;
  for (let from = point - 1; from >= 1; from--) {
    if (at(side.opposing, from) > 0) safe *= 1 - at(SHOTS, point - from);
  }
  return 1 - safe;
}

/** Adds one side's features, times `sign`, to the common and special places of the list. */
function addSide(variant: Variant, side: Side, other: Side, sign: number, list: number[]): void {
  const { own, closed } = side;
  const opposite = OPPOSITE[variant];
  let deep = 0;
  let stacked = 0;
  let outside = at(own, BAR);
  let blocked = 0;
  let trapped = 0;
  let homePoints = 0;
  let held = 0;
  let prime = 0;
  let run = 0;
  for (let p = 1; p <= START; p++) {
    // A point that is closed to the opponent, in the opponent's numbering.
    if (at(other.closed, at(opposite, p)) === 1) {
      held++;
      run++;
      if (run > prime) prime = run;
      if (p <= 6) homePoints++;
    } else run = 0;
    const n = at(own, p);
    if (n === 0) continue;
    if (p <= 2) deep += n * (p === 1 ? 1 : 0.5);
    if (n > 3) stacked += n - 3;
    if (p > 6) outside += n;
    let near = 0;
    for (let ahead = Math.max(1, p - 6); ahead < p; ahead++) near += at(closed, ahead);
    blocked += Math.min(n, 4) * near;
    trapped += (Math.min(n, 4) * near * near * near) / 6;
  }

  // `toRoll` and `raceLead` come first and belong to both sides together.
  let next = 2;
  const add = (value: number) => {
    list[next] = at(list, next) + sign * value;
    next++;
  };
  add(side.pips / 100);
  add(at(own, OFF) / 15);
  add(doubleDanger(side, other));
  add(deep / 10);
  add(stacked / 10);
  add(outside / 15);
  add(blocked / 50);
  add(prime / 6);
  add(trapped / 100);
  add(homePoints / 6);

  if (variant === 'portes') {
    const bar = at(own, BAR);
    let entry = 0;
    let anchors = 0;
    for (let p = 19; p <= START; p++) {
      entry += at(closed, p);
      if (at(own, p) > 1) anchors++;
    }
    let blots = 0;
    for (let p = 1; p <= START; p++) {
      if (at(own, p) === 1) blots += (risk(side, p, at(other.own, BAR)) * (25 - p)) / 25;
    }
    add(bar);
    add((bar * entry) / 6);
    add(blots);
    add(anchors / 2);
  } else if (variant === 'plakoto') {
    let depth = 0;
    for (const p of side.pinned) depth += p / 24;
    let pinRisk = 0;
    let mana = 0;
    for (let p = 1; p <= START; p++) {
      if (at(own, p) !== 1 || at(side.opposing, p) > 0) continue;
      const chance = risk(side, p, 0);
      pinRisk += (chance * p) / 24;
      if (p === START) mana = chance;
    }
    add(side.pinned.length / 2);
    add(depth);
    add(pinRisk);
    add(mana);
    add(at(own, START) / 15);
  } else {
    let past = 0;
    for (let p = 0; p <= 11; p++) past += at(own, p);
    add(past > 0 ? 1 : 0);
    add(at(own, START) / 15);
    add(held / 12);
  }
}

const me = new Side();
const them = new Side();

/** The features of a position, from the side of the player to roll. The order is `FEATURES`. */
export function featuresOf(state: GameState): number[] {
  const { variant, turn } = state;
  me.read(state, turn);
  them.read(state, otherPlayer(turn));
  const list = Array<number>(FEATURES[variant].length).fill(0);
  const lead = them.pips - me.pips;
  list[0] = 1;
  list[1] = between(lead / Math.sqrt(me.pips + them.pips + 25) / 3, -3, 3);
  addSide(variant, me, them, 1, list);
  addSide(variant, them, me, -1, list);
  return list;
}
