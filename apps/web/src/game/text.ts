import {
  applyGameOutcome,
  createMatch,
  createPlay,
  exportGame,
  importGame,
  replayGame,
  result,
  type GameEnd,
  type GameRecord,
  type MatchFormat,
  type Termination,
} from '@opentavli/rules';
import type { ReplayedGame } from './replay.ts';

function terminationOf({ end }: ReplayedGame): Termination {
  if (end.result) {
    if (end.result.type === 'win' && end.result.reason === 'resignation') {
      const { winner, points } = end.result;
      return { type: 'resignation', winner, points };
    }
    return { type: 'normal' };
  }
  const winner = end.match?.winner;
  // Whoever gives up the whole match leaves the game as it is.
  return end.endedBy === 'timeout' && winner != null
    ? { type: 'timeout', winner }
    : { type: 'unfinished' };
}

/** A replayed game in the text format of docs/NOTATION.md. */
export const gameToText = (game: ReplayedGame): string =>
  exportGame({
    start: game.start,
    turns: game.turns.map(({ dice, steps }) => ({ dice, steps })),
    termination: terminationOf(game),
  });

/** Reads a game to go through and analyse. Throws a RulesError if it is not correct. */
export function gameFromText(text: string): ReplayedGame {
  const record: GameRecord = importGame(text);
  const { start, termination } = record;
  const states = replayGame(record);
  const state = states.at(-1) ?? start;
  const turns = record.turns.map((turn, i) => ({ ...turn, before: states[i] ?? start }));
  const format: MatchFormat = { type: 'game', variant: start.variant };
  const match = createMatch(format, start.config, start.turn);
  const play = { ...createPlay(format, start.config), state, turns, match };

  const end: GameEnd | null =
    termination.type === 'resignation'
      ? { ...termination, type: 'win', reason: 'resignation' }
      : result(state);
  if (end) {
    const endedBy = termination.type === 'resignation' ? 'resignation' : 'play';
    const over = applyGameOutcome(match, end);
    return {
      start,
      turns,
      end: { ...play, phase: 'matchOver', match: over, result: end, endedBy },
    };
  }
  if (termination.type === 'timeout') {
    const lost = { ...match, over: true, winner: termination.winner };
    return { start, turns, end: { ...play, phase: 'matchOver', match: lost, endedBy: 'timeout' } };
  }
  return { start, turns, end: { ...play, phase: 'roll' } };
}
