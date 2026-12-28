import {
  applyGameOutcome,
  applyTurn,
  createMatch,
  initialState,
  legalNextSteps,
  openingStarter,
  result,
  startNextGame,
  type Dice,
  type GameResult,
  type GameState,
  type MatchFormat,
  type MatchState,
  type Player,
  type RuleConfig,
  type Step,
  type Turn,
} from '@opentavli/rules';

/** Everything that happens in a local match. Replaying the list rebuilds the match. */
export type LocalAction =
  | { type: 'opening'; dice: Dice }
  | { type: 'roll'; dice: Dice }
  | { type: 'turn'; steps: Turn }
  | { type: 'next' };

export interface PlayedTurn {
  /** The position before the turn. */
  before: GameState;
  dice: Dice;
  steps: Turn;
}

export interface LocalGame {
  format: MatchFormat;
  config: RuleConfig;
  actions: readonly LocalAction[];
  phase: 'opening' | 'roll' | 'move' | 'gameOver' | 'matchOver';
  /** Null until the opening roll decides who starts. */
  match: MatchState | null;
  state: GameState;
  /** The latest opening roll of the first game: player 1's die, then player 2's. */
  opening: Dice | null;
  /** The roll being played. */
  dice: Dice | null;
  /** The turns of the current game. */
  turns: readonly PlayedTurn[];
  result: GameResult | null;
}

export function createLocalGame(format: MatchFormat, config: RuleConfig): LocalGame {
  const variant = createMatch(format, config, 0).variant;
  return {
    format,
    config,
    actions: [],
    phase: 'opening',
    match: null,
    state: initialState(variant, config, 0),
    opening: null,
    dice: null,
    turns: [],
    result: null,
  };
}

export function applyAction(game: LocalGame, action: LocalAction): LocalGame {
  const next = { ...game, actions: [...game.actions, action] };
  const wrongPhase = () => new Error(`Cannot ${action.type} in phase ${game.phase}`);
  switch (action.type) {
    case 'opening': {
      if (game.phase !== 'opening') throw wrongPhase();
      const starter: Player | null = openingStarter(action.dice);
      if (starter === null) return { ...next, opening: action.dice };
      const match = createMatch(game.format, game.config, starter);
      return { ...next, opening: action.dice, phase: 'roll', match, state: startNextGame(match) };
    }
    case 'roll':
      if (game.phase !== 'roll') throw wrongPhase();
      return { ...next, phase: 'move', dice: action.dice };
    case 'turn': {
      if (game.phase !== 'move' || !game.dice || !game.match) throw wrongPhase();
      const state = applyTurn(game.state, game.dice, action.steps);
      const turns = [...game.turns, { before: game.state, dice: game.dice, steps: action.steps }];
      const outcome = result(state);
      if (!outcome) return { ...next, phase: 'roll', state, turns, dice: null };
      const match = applyGameOutcome(game.match, outcome);
      return {
        ...next,
        phase: match.over ? 'matchOver' : 'gameOver',
        match,
        state,
        turns,
        dice: null,
        result: outcome,
      };
    }
    case 'next':
      if (game.phase !== 'gameOver' || !game.match) throw wrongPhase();
      return {
        ...next,
        phase: 'roll',
        state: startNextGame(game.match),
        opening: null,
        turns: [],
        result: null,
      };
  }
}

/** The last point is 0 for bearing off. */
export type Destinations = ReadonlyMap<number, Turn>;

/**
 * Where the checker on `from` can go now, using one die or several in a row. Each destination
 * maps to the shortest way there, and to the smallest die that bears the checker off.
 */
export function destinations(
  state: GameState,
  dice: Dice,
  partial: Turn,
  from: number,
): Destinations {
  const found = new Map<number, Turn>();
  let paths: Step[][] = [[]];
  while (paths.length > 0) {
    const longer: Step[][] = [];
    for (const path of paths) {
      const at = path.at(-1)?.to ?? from;
      const steps = legalNextSteps(state, dice, [...partial, ...path])
        .filter((step) => step.from === at)
        .sort((a, b) => a.die - b.die);
      for (const step of steps) {
        if (found.has(step.to)) continue;
        const extended = [...path, step];
        found.set(step.to, extended);
        if (step.to > 0) longer.push(extended);
      }
    }
    paths = longer;
  }
  return found;
}

/** The dice of a roll in display order, each marked as used or not. */
export function diceUsage(dice: Dice, partial: Turn): { value: number; used: boolean }[] {
  const spent = partial.map((step) => step.die);
  const all = dice[0] === dice[1] ? [...dice, ...dice] : [...dice];
  return all.map((value) => {
    const index = spent.indexOf(value);
    if (index >= 0) spent.splice(index, 1);
    return { value, used: index >= 0 };
  });
}
