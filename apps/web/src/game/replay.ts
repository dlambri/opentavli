import {
  applyAction,
  createPlay,
  type GameState,
  type MatchFormat,
  type MatchPlay,
  type PlayAction,
  type PlayedTurn,
  type RuleConfig,
} from '@opentavli/rules';

export interface ReplayedGame {
  start: GameState;
  turns: readonly PlayedTurn[];
  /** The match right after the last thing that happened in this game. */
  end: MatchPlay;
}

/** Splits a match into its games. Throws a RulesError if the actions are not legal. */
export function replayMatch(
  format: MatchFormat,
  config: RuleConfig,
  actions: readonly PlayAction[],
): ReplayedGame[] {
  const games: ReplayedGame[] = [];
  let play = createPlay(format, config);
  const finish = () => {
    // A match can end before the first roll of a game.
    if (play.match) {
      games.push({ start: play.turns[0]?.before ?? play.state, turns: play.turns, end: play });
    }
  };
  for (const action of actions) {
    if (action.type === 'next') finish();
    play = applyAction(play, action);
  }
  finish();
  return games;
}
