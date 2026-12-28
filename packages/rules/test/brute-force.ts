/**
 * A deliberately simple move generator used only to check the real one. It shares no code with
 * it: the board is 24 absolute points holding individually identified checkers, and every
 * sequence of steps is listed before any rule about dice usage is applied.
 */
import type { Dice, GameState, Player } from '../src/index.ts';

interface Checker {
  id: number;
  owner: Player;
}
interface Board {
  /** Each point lists its checkers from bottom to top. A pinned checker is at the bottom. */
  points: Checker[][];
  bar: [Checker[], Checker[]];
  off: [number, number];
}
export interface BruteStep {
  from: number;
  to: number;
  die: number;
}
interface Ending {
  steps: BruteStep[];
  board: Board;
  gameOver: boolean;
}
export interface BruteTurn {
  steps: BruteStep[];
  /** A canonical text of the resulting board. */
  key: string;
}

export function absolute(variant: string, player: Player, point: number): number {
  if (player === 0) return point - 1;
  return variant === 'fevga' ? (point + 11) % 24 : 24 - point;
}

const describeBoard = (board: Board): string =>
  JSON.stringify([
    board.points.map((stack) => stack.map((c) => c.owner).join('')),
    board.bar.map((b) => b.length),
    board.off,
  ]);

export function toBoard(state: GameState): Board {
  let id = 0;
  const board: Board = {
    points: Array.from({ length: 24 }, () => []),
    bar: [[], []],
    off: [state.points[0][0] ?? 0, state.points[1][0] ?? 0],
  };
  for (const owner of [0, 1] as const) {
    for (let point = 1; point <= 25; point++) {
      for (let n = state.points[owner][point] ?? 0; n > 0; n--) {
        const checker = { id: id++, owner };
        if (point === 25) board.bar[owner].push(checker);
        else {
          const stack = board.points[absolute(state.variant, owner, point)];
          if (state.pinned[owner].includes(point)) stack?.unshift(checker);
          else stack?.push(checker);
        }
      }
    }
  }
  return board;
}

export const boardKey = (state: GameState): string => describeBoard(toBoard(state));

export function bruteForceTurns(state: GameState, dice: Dice): BruteTurn[] {
  const { variant, config, turn: me } = state;
  const them: Player = me === 0 ? 1 : 0;
  const at = (board: Board, player: Player, point: number): Checker[] =>
    board.points[absolute(variant, player, point)] ?? [];
  const count = (board: Board, player: Player, point: number): number =>
    at(board, player, point).filter((c) => c.owner === player).length;
  const isPinned = (board: Board, player: Player, point: number): boolean => {
    const stack = at(board, player, point);
    return stack[0]?.owner === player && stack.some((c) => c.owner !== player);
  };
  const range = (from: number, to: number): number[] =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);

  function gameOver(board: Board): boolean {
    if (board.off[me] === 15) return true;
    if (variant !== 'plakoto') return false;
    return isPinned(board, them, 24) && (count(board, me, 24) === 0 || isPinned(board, me, 24));
  }

  function holdsPrimeBeforeStack(board: Board): boolean {
    const stack = range(7, 24).find((point) => count(board, them, point) === 15);
    return (
      stack !== undefined &&
      range(stack - 6, stack - 1).every((p) => {
        return at(board, them, p).some((c) => c.owner === me);
      })
    );
  }

  const before = toBoard(state);
  function allowedEnd(board: Board): boolean {
    if (variant !== 'fevga') return true;
    if (config.forbidStartQuadrantPrime && range(19, 24).every((p) => count(board, me, p) > 0)) {
      return false;
    }
    return !(
      config.forbidPrimeBeforeFullStack &&
      holdsPrimeBeforeStack(board) &&
      !holdsPrimeBeforeStack(before)
    );
  }

  function tryStep(board: Board, from: number, die: number, frozen: number[]) {
    const source = from === 25 ? board.bar[me] : at(board, me, from);
    const mover = source.findLast((c) => c.owner === me && !frozen.includes(c.id));
    if (!mover) return null;
    if (board.bar[me].length > 0 && from !== 25) return null;
    if (from !== 25 && isPinned(board, me, from)) return null;
    if (variant === 'fevga') {
      const passed = board.off[me] > 0 || range(1, 11).some((p) => count(board, me, p) > 0);
      const started = range(12, 23).some((p) => count(board, me, p) > 0);
      if (!passed && started && from === 24) return null;
    }
    const to = Math.max(from - die, 0);
    const next: Board = {
      points: board.points.map((stack) => [...stack]),
      bar: [[...board.bar[0]], [...board.bar[1]]],
      off: [...board.off],
    };
    const remove = (stack: Checker[]) =>
      stack.splice(
        stack.findIndex((c) => c.id === mover.id),
        1,
      );
    let hit = false;
    if (to === 0) {
      if (board.bar[me].length > 0) return null;
      if (range(7, 24).some((p) => count(board, me, p) > 0)) return null;
      if (die > from && range(from + 1, 24).some((p) => count(board, me, p) > 0)) return null;
      if (
        variant === 'plakoto' &&
        !config.allowBearOffWhilePinnedInHome &&
        range(1, 6).some((p) => isPinned(board, me, p))
      ) {
        return null;
      }
      next.off[me]++;
    } else {
      const opponents = count(board, them, pointFor(them, me, to));
      if (variant === 'fevga' && opponents > 0) return null;
      if (opponents > 1) return null;
      if (variant === 'plakoto' && isPinned(board, me, to)) return null;
      const target = at(next, me, to);
      if (variant === 'portes' && opponents === 1) {
        next.bar[them].push(...target.splice(0));
        hit = true;
      }
      target.push(mover);
    }
    remove(from === 25 ? next.bar[me] : at(next, me, from));
    const freeze = hit && to <= 6 && !config.allowHitAndRunInHome ? [...frozen, mover.id] : frozen;
    return { board: next, step: { from, to, die }, frozen: freeze };
  }

  /** The point where `player` sees the place that `other` calls `point`. */
  function pointFor(player: Player, other: Player, point: number): number {
    const place = absolute(variant, other, point);
    return range(1, 24).find((p) => absolute(variant, player, p) === place) ?? -1;
  }

  const endings: Ending[] = [];
  function explore(board: Board, left: number[], steps: BruteStep[], frozen: number[]): void {
    const over = steps.length > 0 && gameOver(board);
    if (steps.length === 0 || over || allowedEnd(board)) {
      endings.push({ steps, board, gameOver: over });
    }
    if (over) return;
    for (const die of new Set(left)) {
      const rest = [...left];
      rest.splice(rest.indexOf(die), 1);
      for (const from of range(1, 25)) {
        const moved = tryStep(board, from, die, frozen);
        if (moved) explore(moved.board, rest, [...steps, moved.step], moved.frozen);
      }
    }
  }
  explore(before, dice[0] === dice[1] ? Array<number>(4).fill(dice[0]) : [...dice], [], []);

  const most = Math.max(...endings.map((e) => e.steps.length));
  const larger = Math.max(...dice);
  const longest = endings.filter((e) => e.steps.length === most);
  const mustPlayLarger = most === 1 && longest.some((e) => e.steps[0]?.die === larger);
  return endings
    .filter(
      (e) =>
        e.gameOver || (e.steps.length === most && !(mustPlayLarger && e.steps[0]?.die !== larger)),
    )
    .map((e) => ({ steps: e.steps, key: describeBoard(e.board) }));
}
