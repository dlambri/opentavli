import {
  BAR,
  OFF,
  otherPlayer,
  RulesError,
  START,
  type GameResult,
  type GameState,
  type Player,
  type RuleConfig,
  type Variant,
} from './types.ts';

/** The opponent's number for one of a player's points. The mapping is its own inverse. */
export const opponentPoint = (variant: Variant, point: number): number =>
  variant === 'fevga' ? ((point + 11) % 24) + 1 : 25 - point;

const SETUP: Record<Variant, Record<number, number>> = {
  portes: { 24: 2, 13: 5, 8: 3, 6: 5 },
  plakoto: { 24: 15 },
  fevga: { 24: 15 },
};

export function initialState(
  variant: Variant,
  config: Readonly<RuleConfig>,
  starter: Player,
): GameState {
  const points = Array.from({ length: 26 }, (_, point) => SETUP[variant][point] ?? 0);
  return {
    variant,
    config: { ...config },
    turn: starter,
    points: [points, [...points]],
    pinned: [[], []],
  };
}

export function result(state: GameState): GameResult | null {
  const { points, pinned, variant } = state;
  for (const winner of [0, 1] as const) {
    if (points[winner][OFF] === 15) {
      const loserHasBorneOff = (points[otherPlayer(winner)][OFF] ?? 0) > 0;
      return { type: 'win', winner, points: loserHasBorneOff ? 1 : 2, reason: 'bearOff' };
    }
  }
  if (variant !== 'plakoto') return null;
  // A checker pinned on its start is alone there, so it is the mana.
  const manaPinned = pinned.map((list) => list.includes(START));
  if (manaPinned[0] && manaPinned[1]) return { type: 'draw', reason: 'bothManasPinned' };
  for (const winner of [0, 1] as const) {
    if (manaPinned[otherPlayer(winner)] && points[winner][START] === 0) {
      return { type: 'win', winner, points: 2, reason: 'mana' };
    }
  }
  return null;
}

/** Throws a RulesError unless the state is a possible arrangement of checkers. */
export function validateState(state: GameState): void {
  const { variant, points, pinned } = state;
  const fail = (message: string): never => {
    throw new RulesError(`Invalid position: ${message}`);
  };
  for (const player of [0, 1] as const) {
    const own = points[player];
    if (own.length !== 26 || own.some((n) => !Number.isInteger(n) || n < 0)) {
      fail('bad checker counts');
    }
    if (own.reduce((sum, n) => sum + n, 0) !== 15) fail('each player needs 15 checkers');
    if (variant !== 'portes' && own[BAR] !== 0) fail('only Portes has a bar');
    if (variant !== 'plakoto' && pinned[player].length > 0) fail('only Plakoto has pins');
    if (pinned[player].some((p, i, all) => i > 0 && p >= (all[i - 1] ?? 0))) {
      fail('pinned points must be listed once, highest first');
    }
    for (const point of pinned[player]) {
      if (point < 1 || point > 24 || own[point] !== 1) fail('a pinned checker must be alone');
      if (!points[otherPlayer(player)][opponentPoint(variant, point)]) fail('a pin needs a pinner');
    }
  }
  if (points[0][OFF] === 15 && points[1][OFF] === 15) fail('both players have finished');
  for (let point = 1; point <= 24; point++) {
    const theirs = opponentPoint(variant, point);
    if (points[0][point] && points[1][theirs]) {
      const pins = Number(pinned[0].includes(point)) + Number(pinned[1].includes(theirs));
      if (pins !== 1) fail('a shared point needs exactly one pinned checker');
    }
  }
}
