import { initialState, result } from './board.ts';
import {
  applyGameOutcome,
  createMatch,
  openingStarter,
  startNextGame,
  type MatchFormat,
  type MatchState,
} from './match.ts';
import { applyTurn } from './search.ts';
import {
  OFF,
  otherPlayer,
  RulesError,
  type Dice,
  type GameResult,
  type GameState,
  type Player,
  type RuleConfig,
  type Turn,
} from './types.ts';

/** Everything that can happen in a match. Replaying the list rebuilds the match. */
export type PlayAction =
  | { type: 'opening'; dice: Dice }
  | { type: 'roll'; dice: Dice }
  | { type: 'turn'; steps: Turn }
  | { type: 'next' }
  /** Ends the game, or becomes an offer when the opponent must agree to 1 point. */
  | { type: 'resign'; player: Player; points: 1 | 2 }
  | { type: 'answerResign'; player: Player; accept: boolean }
  | { type: 'withdrawResign'; player: Player }
  | { type: 'resignMatch'; player: Player }
  | { type: 'timeout'; player: Player };

export interface PlayedTurn {
  /** The position before the turn. */
  before: GameState;
  dice: Dice;
  steps: Turn;
}

export type GameEnd =
  GameResult | { type: 'win'; winner: Player; points: 1 | 2; reason: 'resignation' };

export interface MatchPlay {
  format: MatchFormat;
  config: RuleConfig;
  actions: readonly PlayAction[];
  phase: 'opening' | 'roll' | 'move' | 'gameOver' | 'matchOver';
  /** Null until the opening roll decides who starts. */
  match: MatchState | null;
  state: GameState;
  /** The latest opening roll of the first game: player 1's die, then player 2's. */
  opening: Dice | null;
  /** The roll being played. */
  dice: Dice | null;
  /** The number of roll events so far in the current game. */
  rolls: number;
  /** The turns of the current game. */
  turns: readonly PlayedTurn[];
  /** How the current game ended. */
  result: GameEnd | null;
  /** How the game before this one ended. */
  previousResult: GameEnd | null;
  /** How the match ended. */
  endedBy: 'play' | 'resignation' | 'timeout' | null;
  /** Whether each player has a 1-point resignation waiting for an answer. */
  resignOffers: readonly [boolean, boolean];
  /** The turn number at which each player last made an offer in this game, or -1. */
  lastOfferTurn: readonly [number, number];
}

const NEW_GAME = {
  dice: null,
  rolls: 0,
  turns: [],
  result: null,
  resignOffers: [false, false],
  lastOfferTurn: [-1, -1],
} as const;

export function createPlay(format: MatchFormat, config: RuleConfig): MatchPlay {
  const { variant } = createMatch(format, config, 0);
  return {
    ...NEW_GAME,
    format,
    config,
    actions: [],
    phase: 'opening',
    match: null,
    state: initialState(variant, config, 0),
    opening: null,
    previousResult: null,
    endedBy: null,
  };
}

const withPlayer = <T>(pair: readonly [T, T], player: Player, value: T): [T, T] =>
  player === 0 ? [value, pair[1]] : [pair[0], value];

/** Whether resigning the game for this many points needs the opponent's agreement. */
export const resignNeedsAnswer = (state: GameState, player: Player, points: 1 | 2): boolean =>
  points === 1 && state.points[player][OFF] === 0;

function endGame(play: MatchPlay, result: GameEnd): MatchPlay {
  if (!play.match) throw new RulesError('The match has not started');
  const match = applyGameOutcome(play.match, result);
  return {
    ...play,
    phase: match.over ? 'matchOver' : 'gameOver',
    match,
    dice: null,
    result,
    resignOffers: [false, false],
    endedBy: match.over ? (result.reason === 'resignation' ? 'resignation' : 'play') : null,
  };
}

const resigned = (loser: Player, points: 1 | 2): GameEnd => ({
  type: 'win',
  winner: otherPlayer(loser),
  points,
  reason: 'resignation',
});

/** Applies one action. Throws a RulesError if it is not allowed now. */
export function applyAction(play: MatchPlay, action: PlayAction): MatchPlay {
  const { phase, match } = play;
  const next: MatchPlay = { ...play, actions: [...play.actions, action] };
  const reject = (): never => {
    throw new RulesError(`Cannot ${action.type} in phase ${phase}`);
  };
  const inGame = phase === 'roll' || phase === 'move';
  switch (action.type) {
    case 'opening': {
      if (phase !== 'opening') return reject();
      const starter = openingStarter(action.dice);
      const rolled = { ...next, opening: action.dice, rolls: play.rolls + 1 };
      if (starter === null) return rolled;
      const started = createMatch(play.format, play.config, starter);
      return { ...rolled, phase: 'roll', match: started, state: startNextGame(started) };
    }
    case 'roll':
      if (phase !== 'roll') return reject();
      return { ...next, phase: 'move', dice: action.dice, rolls: play.rolls + 1 };
    case 'turn': {
      if (phase !== 'move' || !play.dice) return reject();
      const { turn } = play.state;
      const state = applyTurn(play.state, play.dice, action.steps);
      const turns = [...play.turns, { before: play.state, dice: play.dice, steps: action.steps }];
      // The opponent has now completed a turn without accepting, so their offer expires.
      const resignOffers = withPlayer(play.resignOffers, otherPlayer(turn), false);
      const played = { ...next, state, turns, resignOffers };
      const outcome = result(state);
      return outcome ? endGame(played, outcome) : { ...played, phase: 'roll', dice: null };
    }
    case 'next':
      if (phase !== 'gameOver' || !match) return reject();
      return {
        ...next,
        ...NEW_GAME,
        phase: 'roll',
        state: startNextGame(match),
        opening: null,
        previousResult: play.result,
      };
    case 'resign': {
      if (!inGame) return reject();
      const { player, points } = action;
      if (!resignNeedsAnswer(play.state, player, points)) {
        return endGame(next, resigned(player, points));
      }
      if (play.resignOffers[player] || play.lastOfferTurn[player] === play.turns.length) {
        throw new RulesError('Only one resignation offer is allowed per turn');
      }
      return {
        ...next,
        resignOffers: withPlayer(play.resignOffers, player, true),
        lastOfferTurn: withPlayer(play.lastOfferTurn, player, play.turns.length),
      };
    }
    case 'answerResign': {
      const loser = otherPlayer(action.player);
      if (!inGame || !play.resignOffers[loser]) return reject();
      if (action.accept) return endGame(next, resigned(loser, 1));
      return { ...next, resignOffers: withPlayer(play.resignOffers, loser, false) };
    }
    case 'withdrawResign':
      if (!inGame || !play.resignOffers[action.player]) return reject();
      return { ...next, resignOffers: withPlayer(play.resignOffers, action.player, false) };
    case 'resignMatch':
    case 'timeout':
      if (!inGame || !match) return reject();
      return {
        ...next,
        phase: 'matchOver',
        match: { ...match, over: true, winner: otherPlayer(action.player) },
        dice: null,
        resignOffers: [false, false],
        endedBy: action.type === 'timeout' ? 'timeout' : 'resignation',
      };
  }
}
