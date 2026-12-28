import { initialState } from './board.ts';
import {
  RulesError,
  VARIANTS,
  type Dice,
  type GameState,
  type Player,
  type RuleConfig,
  type Variant,
} from './types.ts';

export type MatchTarget = 3 | 5 | 7;
export const DEFAULT_MATCH_TARGET: MatchTarget = 5;

export type MatchFormat =
  | { type: 'tavli'; target: MatchTarget }
  | { type: 'variant'; variant: Variant; target: MatchTarget }
  | { type: 'game'; variant: Variant };

/** How a game counts for the match. Every GameResult is one, and so is a resignation. */
export type GameOutcome = { type: 'win'; winner: Player; points: 1 | 2 } | { type: 'draw' };

export interface MatchState {
  readonly format: MatchFormat;
  readonly config: Readonly<RuleConfig>;
  readonly scores: readonly [number, number];
  /** The current game, counted from 1, or the last one once the match is over. */
  readonly gameNumber: number;
  readonly variant: Variant;
  readonly starter: Player;
  readonly over: boolean;
  /** Null while the match runs, and after a drawn single game. */
  readonly winner: Player | null;
}

/** Who starts the first game after player 1 and player 2 roll one die each. Null is a tie. */
export function openingStarter([first, second]: Dice): Player | null {
  if (first === second) return null;
  return first > second ? 0 : 1;
}

export function createMatch(
  format: MatchFormat,
  config: Readonly<RuleConfig>,
  starter: Player,
): MatchState {
  return {
    format,
    config,
    scores: [0, 0],
    gameNumber: 1,
    variant: format.type === 'tavli' ? 'portes' : format.variant,
    starter,
    over: false,
    winner: null,
  };
}

/** The first position of the match's current game. */
export function startNextGame(match: MatchState): GameState {
  if (match.over) throw new RulesError('The match is over');
  return initialState(match.variant, match.config, match.starter);
}

function nextVariant({ format, config, variant }: MatchState, outcome: GameOutcome): Variant {
  if (format.type !== 'tavli') return variant;
  if (outcome.type === 'draw' && config.afterDraw === 'replay') return variant;
  return VARIANTS[(VARIANTS.indexOf(variant) + 1) % VARIANTS.length] ?? variant;
}

export function applyGameOutcome(match: MatchState, outcome: GameOutcome): MatchState {
  if (match.over) throw new RulesError('The match is over');
  const { format } = match;
  const winner = outcome.type === 'win' ? outcome.winner : null;
  const gained = outcome.type === 'win' ? outcome.points : 0;
  const scores: [number, number] = [
    match.scores[0] + (winner === 0 ? gained : 0),
    match.scores[1] + (winner === 1 ? gained : 0),
  ];
  if (format.type === 'game' || Math.max(...scores) >= format.target) {
    return { ...match, scores, over: true, winner };
  }
  return {
    ...match,
    scores,
    gameNumber: match.gameNumber + 1,
    variant: nextVariant(match, outcome),
    starter: winner ?? match.starter,
  };
}
