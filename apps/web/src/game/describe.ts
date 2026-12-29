import {
  formatTurn,
  opponentPoint,
  type GameEnd,
  type GameState,
  type MatchPlay,
  type Player,
  type Turn,
} from '@opentavli/rules';
import type { Messages } from '../i18n.ts';

export const other = (player: Player): Player => (player === 0 ? 1 : 0);

/** The moves of a turn in words, such as "24 to 18 hit, 6 to off". */
export function describeTurn(t: Messages, before: GameState, steps: Turn): string {
  if (steps.length === 0) return t.passed;
  return formatTurn(before, steps)
    .split(' ')
    .map((token) => {
      const [from = '', to = ''] = token.replace(/\(\d\)|[*^]/g, '').split('/');
      const name = (place: string) => (place === 'bar' ? t.bar : place === 'off' ? t.off : place);
      const mark = token.endsWith('*') ? ` ${t.hits}` : token.endsWith('^') ? ` ${t.pins}` : '';
      return t.step(name(from), name(to)) + mark;
    })
    .join(', ');
}

function describeEnd(t: Messages, end: GameEnd): string {
  if (end.type === 'draw') return t.drawn;
  if (end.reason === 'mana') return t.wonByMana(end.winner);
  const won = t.wonPoints(end.winner, end.points);
  return end.reason === 'resignation' ? `${t.resigned(other(end.winner))} ${won}` : won;
}

/** How a finished game ended, and the match with it. */
export function describeEnding(t: Messages, { result, match, endedBy }: MatchPlay): string {
  const parts: string[] = result ? [describeEnd(t, result)] : [];
  if (match?.winner != null) {
    const { winner, scores, format } = match;
    if (!result) {
      const loser = other(winner);
      parts.push(endedBy === 'timeout' ? t.outOfTime(loser) : t.resigned(loser));
      parts.push(t.wonWholeMatch(winner));
    } else if (format.type !== 'game') {
      parts.push(t.wonMatch(winner, scores[winner], scores[other(winner)]));
    }
  }
  return parts.join(' ');
}

/** What just happened and what comes next, for the status line and screen readers. */
export function describeStatus(
  t: Messages,
  game: MatchPlay,
  partial: Turn,
  canMove: boolean,
): string {
  const { state, opening, dice, turns, previousResult } = game;
  const last = turns.at(-1);
  const lastText = last
    ? t.played(last.before.turn, describeTurn(t, last.before, last.steps))
    : null;
  switch (game.phase) {
    case 'opening':
      return opening ? t.openingTie(opening[0]) : t.whoStarts;
    case 'roll': {
      const before =
        lastText ??
        (opening ? t.openingWon(opening[0], opening[1], state.turn) : null) ??
        (previousResult && describeEnd(t, previousResult));
      return [before, t.toRoll(state.turn)].filter(Boolean).join(' ');
    }
    case 'move': {
      if (!dice) return '';
      const rolled = t.rolled(state.turn, dice[0], dice[1]);
      if (partial.length === 0) return canMove ? rolled : `${rolled} ${t.noMove}`;
      const moved = `${describeTurn(t, state, partial)}.`;
      return canMove ? moved : `${moved} ${t.confirmOrUndo}`;
    }
    default: {
      return [lastText, describeEnding(t, game)].filter(Boolean).join(' ');
    }
  }
}

/** The checkers of both players on one of `player`'s points. */
export function describePoint(
  t: Messages,
  state: GameState,
  player: Player,
  point: number,
): string {
  const views = [
    { owner: player, at: point },
    { owner: other(player), at: opponentPoint(state.variant, point) },
  ];
  const parts = views.flatMap(({ owner, at }) => {
    const n = state.points[owner][at] ?? 0;
    if (n === 0) return [];
    const text = t.checkers(owner, n);
    return [state.pinned[owner].includes(at) ? t.pinned(text) : text];
  });
  return parts.length > 0 ? parts.join('; ') : t.empty;
}

/** All of a player's checkers. The points have that player's own numbers, or those of `viewer`. */
export function describePlayer(
  t: Messages,
  state: GameState,
  player: Player,
  viewer: Player = player,
): string {
  const points = state.points[player];
  const places: string[] = [];
  if (points[25]) places.push(t.onBar(points[25]));
  for (let point = 24; point >= 1; point--) {
    const n = points[point] ?? 0;
    if (n === 0) continue;
    const text = t.atPoint(n, viewer === player ? point : opponentPoint(state.variant, point));
    places.push(state.pinned[player].includes(point) ? t.pinned(text) : text);
  }
  if (points[0]) places.push(t.borneOff(points[0]));
  return t.positionOf(player, places.join(', '));
}
