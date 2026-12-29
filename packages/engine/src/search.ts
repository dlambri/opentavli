import { encode, legalOutcomes, result } from '@opentavli/rules';
import type { Dice, GameState, Player, Turn, Variant } from '@opentavli/rules';
import { EVALUATORS, valueFor, type Evaluator } from './evaluator.ts';
import { loadEvaluator } from './load.ts';

export interface SearchSettings {
  /** How many further rolls are looked at after a turn. 0 judges the position right away. */
  depth: number;
  /** How many of the best-looking turns are searched deeper. The others keep a first estimate. */
  candidates: number;
}

export interface RankedTurn {
  steps: Turn;
  /** The position after the turn. */
  state: GameState;
  /** The points that the player wins on average after this turn. An estimate. */
  equity: number;
  /** Whether the turn was searched deeper, or only judged at first sight. */
  searched: boolean;
}

/** The 21 different rolls. A double comes up half as often as the others. */
export const ROLLS: readonly { dice: Dice; probability: number }[] = [1, 2, 3, 4, 5, 6].flatMap(
  (high) =>
    Array.from({ length: high }, (_, i) => ({
      dice: [high, i + 1] as const,
      probability: high === i + 1 ? 1 / 36 : 2 / 36,
    })),
);

/** Below the top level, only this many turns are looked at closely. */
const INNER_CANDIDATES = 3;
const CACHE_SIZE = 50_000;

const byEquity = (a: { equity: number }, b: { equity: number }): number => b.equity - a.equity;

/**
 * Finds good turns by looking ahead over all rolls, weighted by how likely they are. It gets
 * nothing but a position and a roll, so it cannot know future dice.
 */
export class Engine {
  readonly #evaluators: Record<Variant, Evaluator>;
  /** Values for the player to roll, by position and depth. */
  readonly #cache = new Map<string, number>();

  readonly #prepared = new Map<Variant, Promise<void>>();

  /** Uses the heuristics for every variant that is not given, until `prepare` has loaded more. */
  constructor(evaluators: Partial<Record<Variant, Evaluator>> = {}) {
    this.#evaluators = { ...EVALUATORS, ...evaluators };
  }

  /** Loads the strongest evaluator of a variant. Without it, the heuristics stay in use. */
  prepare(variant: Variant): Promise<void> {
    let prepared = this.#prepared.get(variant);
    if (!prepared) {
      prepared = loadEvaluator(variant).then((evaluator) => {
        this.#evaluators[variant] = evaluator;
        this.#cache.clear();
      });
      this.#prepared.set(variant, prepared);
    }
    return prepared;
  }

  evaluatorId(variant: Variant): string {
    return this.#evaluators[variant].id;
  }

  /** The value of a position for a player before anyone rolls, looking `depth` rolls ahead. */
  value(state: GameState, player: Player, depth: number): number {
    if (depth === 0 || result(state)) {
      return valueFor(this.#evaluators[state.variant], state, player);
    }
    const key = `${depth} ${encode(state)}`;
    let value = this.#cache.get(key);
    if (value === undefined) {
      value = ROLLS.reduce(
        (sum, { dice, probability }) => sum + probability * this.#bestValue(state, dice, depth - 1),
        0,
      );
      if (this.#cache.size >= CACHE_SIZE) this.#cache.clear();
      this.#cache.set(key, value);
    }
    return state.turn === player ? value : -value;
  }

  /**
   * All distinct turns, best first. Turns that were searched deeper come before the others, since
   * the two kinds of estimates cannot be compared. `include` is always searched: it says which
   * turn, given its final position.
   */
  rank(
    state: GameState,
    dice: Dice,
    { depth, candidates }: SearchSettings,
    include?: GameState,
  ): RankedTurn[] {
    const first = legalOutcomes(state, dice).map((outcome) => ({
      ...outcome,
      equity: this.value(outcome.state, state.turn, 0),
      searched: false,
    }));
    first.sort(byEquity);
    if (depth === 0 || first.length < 2) return first.map((turn) => ({ ...turn, searched: true }));
    const wanted = include && encode(include);
    const chosen = first.filter(
      (turn, i) => i < candidates || (wanted !== undefined && encode(turn.state) === wanted),
    );
    const rest = first.filter((turn) => !chosen.includes(turn));
    const deeper = chosen.map((turn) => ({
      ...turn,
      equity: this.value(turn.state, state.turn, depth),
      searched: true,
    }));
    return [...deeper.sort(byEquity), ...rest];
  }

  #bestValue(state: GameState, dice: Dice, depth: number): number {
    const values = legalOutcomes(state, dice).map((outcome) => ({
      state: outcome.state,
      equity: valueFor(this.#evaluators[state.variant], outcome.state, state.turn),
    }));
    if (depth === 0) return values.reduce((best, { equity }) => Math.max(best, equity), -Infinity);
    values.sort(byEquity);
    return values
      .slice(0, INNER_CANDIDATES)
      .reduce((best, v) => Math.max(best, this.value(v.state, state.turn, depth)), -Infinity);
  }
}
