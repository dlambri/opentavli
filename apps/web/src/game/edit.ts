import {
  BAR,
  decode,
  encode,
  OFF,
  opponentPoint,
  type GameState,
  type Player,
  type Variant,
} from '@opentavli/rules';
import { other } from './describe.ts';

type Points = GameState['points'];

/** Changes the lists of one player. */
const replace = <T>(pair: readonly [T, T], player: Player, value: T): readonly [T, T] =>
  player === 0 ? [value, pair[1]] : [pair[0], value];

function shift(points: Points, player: Player, from: number, to: number): Points {
  const own = [...points[player]];
  own[from] = (own[from] ?? 0) - 1;
  own[to] = (own[to] ?? 0) + 1;
  return replace(points, player, own);
}

const withPin = (pins: readonly number[], point: number): number[] =>
  [...pins, point].sort((a, b) => b - a);

/**
 * Puts one more checker of a player on a point or the bar, by the player's own numbering. All
 * checkers that are not on the board count as borne off. Returns null if it cannot stand there.
 */
export function addChecker(state: GameState, player: Player, point: number): GameState | null {
  const { variant, points, pinned } = state;
  if ((points[player][OFF] ?? 0) === 0) return null;
  const placed = { ...state, points: shift(points, player, OFF, point) };
  if (point === BAR) return variant === 'portes' ? placed : null;
  const opponent = other(player);
  const theirPoint = opponentPoint(variant, point);
  const own = points[player][point] ?? 0;
  const theirs = points[opponent][theirPoint] ?? 0;
  if (theirs === 0) return placed;
  if (variant !== 'plakoto') return null;
  if (own > 0) return pinned[player].includes(point) ? null : placed;
  // The new checker lies on top of a single one, and below several.
  return {
    ...placed,
    pinned:
      theirs === 1
        ? replace(pinned, opponent, withPin(pinned[opponent], theirPoint))
        : replace(pinned, player, withPin(pinned[player], point)),
  };
}

/** Takes the top checker from a point or the bar, or returns null if there is none. */
export function removeChecker(state: GameState, player: Player, point: number): GameState | null {
  const { variant, points, pinned } = state;
  const opponent = other(player);
  const theirPoint = point === BAR ? BAR : opponentPoint(variant, point);
  const own = points[player][point] ?? 0;
  const theirs = points[opponent][theirPoint] ?? 0;
  if (own + theirs === 0) return null;
  // Pinned checkers are at the bottom.
  const owner =
    own > 0 && !pinned[player].includes(point) ? player : theirs > 0 ? opponent : player;
  const at = owner === player ? point : theirPoint;
  const last = (points[owner][at] ?? 0) === 1;
  return {
    ...state,
    points: shift(points, owner, at, OFF),
    pinned: last
      ? [
          pinned[0].filter((p) => p !== (player === 0 ? point : theirPoint)),
          pinned[1].filter((p) => p !== (player === 1 ? point : theirPoint)),
        ]
      : pinned,
  };
}

/** An empty board. The rules do not know it, because nobody can have finished twice. */
export function clearBoard(state: GameState): GameState {
  const points = Array.from({ length: 26 }, (_, point) => (point === OFF ? 15 : 0));
  return { ...state, points: [points, [...points]], pinned: [[], []] };
}

/** Whether the position can be shared and analysed. */
export function isPossible(state: GameState): boolean {
  try {
    decode(encode(state));
    return true;
  } catch {
    return false;
  }
}

/** The checkers of one side by point. The others are borne off. */
export type Checkers = Readonly<Record<number, number>>;

/** Describes a position in code, White first. Pins in Plakoto are given by the owner's points. */
export function setUp(
  start: GameState,
  white: Checkers,
  black: Checkers,
  pinned: GameState['pinned'] = [[], []],
): GameState {
  const list = (checkers: Checkers) => {
    const points = Array.from({ length: 26 }, (_, point) => checkers[point] ?? 0);
    points[OFF] = 15 - points.reduce((sum, n) => sum + n, 0);
    return points;
  };
  return { ...start, points: [list(white), list(black)], pinned };
}

export const HOUSE_RULES_OF: Record<
  Variant,
  readonly (
    | 'allowHitAndRunInHome'
    | 'allowBearOffWhilePinnedInHome'
    | 'forbidStartQuadrantPrime'
    | 'forbidPrimeBeforeFullStack'
  )[]
> = {
  portes: ['allowHitAndRunInHome'],
  plakoto: ['allowBearOffWhilePinnedInHome'],
  fevga: ['forbidStartQuadrantPrime', 'forbidPrimeBeforeFullStack'],
};
