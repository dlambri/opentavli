export type Variant = 'portes' | 'plakoto' | 'fevga';
export const VARIANTS: readonly Variant[] = ['portes', 'plakoto', 'fevga'];

export type Player = 0 | 1;
export type Dice = readonly [number, number];

export interface RuleConfig {
  /** Portes: a checker that hit in its own home board may move again in the same turn. */
  allowHitAndRunInHome: boolean;
  /** Plakoto: a player may bear off while one of their checkers is pinned in their home. */
  allowBearOffWhilePinnedInHome: boolean;
  /** Plakoto: after a draw, repeat the variant or go on to the next in the rotation. */
  afterDraw: 'replay' | 'advance';
  /** Fevga: a player may not hold all six points of their starting quadrant, 19-24. */
  forbidStartQuadrantPrime: boolean;
  /** Fevga: a player may not complete a prime directly in front of all 15 opposing checkers. */
  forbidPrimeBeforeFullStack: boolean;
}

export const DEFAULT_CONFIG: Readonly<RuleConfig> = {
  allowHitAndRunInHome: true,
  allowBearOffWhilePinnedInHome: true,
  afterDraw: 'replay',
  forbidStartQuadrantPrime: true,
  forbidPrimeBeforeFullStack: true,
};

/** Stored with every game. Raise it whenever a change alters which turns are legal. */
export const RULES_VERSION = 1;

/** Point numbers with a special meaning, in the owning player's coordinates. */
export const OFF = 0;
export const START = 24;
export const BAR = 25;

/** An immutable position between turns. It is plain JSON. */
export interface GameState {
  readonly variant: Variant;
  readonly config: Readonly<RuleConfig>;
  /** The player to move, or the player who made the last move once the game is over. */
  readonly turn: Player;
  /** Checkers of each player by point: index 0 is borne off, 1-24 the board, 25 the bar. */
  readonly points: readonly [readonly number[], readonly number[]];
  /** Points, highest first, on which each player has a pinned checker. */
  readonly pinned: readonly [readonly number[], readonly number[]];
}

export interface Step {
  /** 1-24, or 25 for the bar. */
  readonly from: number;
  /** 1-24, or 0 for bearing off. */
  readonly to: number;
  readonly die: number;
}

/** The steps of one turn in playing order. An empty turn is a pass. */
export type Turn = readonly Step[];

export type GameResult =
  | { type: 'win'; winner: Player; points: 1 | 2; reason: 'bearOff' | 'mana' }
  | { type: 'draw'; reason: 'bothManasPinned' };

/** Input that breaks the rules or a text format. */
export class RulesError extends Error {
  override name = 'RulesError';
}

export const otherPlayer = (player: Player): Player => (player === 0 ? 1 : 0);
