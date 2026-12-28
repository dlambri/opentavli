import type { Dice, GameState, Turn } from '@opentavli/rules';
import type { Engine, RankedTurn, SearchSettings } from './search.ts';

export const LEVELS = [1, 2, 3, 4, 5] as const;
export type Level = (typeof LEVELS)[number];

interface LevelSettings extends SearchSettings {
  /**
   * How freely the bot leaves the best turn, in points. A turn that loses this much is chosen
   * about a third as often as the best one. 0 always plays the best turn.
   */
  temperature: number;
  /** Turns that lose more than this are never played, so that weak play stays plausible. */
  worstLoss: number;
}

export const LEVEL_SETTINGS: Record<Level, LevelSettings> = {
  1: { depth: 0, candidates: 1, temperature: 0.25, worstLoss: 0.8 },
  2: { depth: 0, candidates: 1, temperature: 0.1, worstLoss: 0.4 },
  3: { depth: 0, candidates: 1, temperature: 0.04, worstLoss: 0.2 },
  4: { depth: 0, candidates: 1, temperature: 0, worstLoss: 0 },
  5: { depth: 1, candidates: 5, temperature: 0, worstLoss: 0 },
};

/** The turn that the bot plays. `random` gives numbers from 0 to 1 and is not used for dice. */
export function chooseTurn(
  engine: Engine,
  state: GameState,
  dice: Dice,
  level: Level,
  random: () => number,
): Turn {
  const { temperature, worstLoss, ...search } = LEVEL_SETTINGS[level];
  const ranked = engine.rank(state, dice, search);
  const [best] = ranked;
  if (!best) return [];
  if (temperature === 0) return best.steps;
  const weight = ({ equity }: RankedTurn) => Math.exp((equity - best.equity) / temperature);
  const plausible = ranked.filter(({ equity }) => best.equity - equity <= worstLoss);
  let left = random() * plausible.reduce((sum, turn) => sum + weight(turn), 0);
  for (const turn of plausible) {
    left -= weight(turn);
    if (left < 0) return turn.steps;
  }
  return best.steps;
}

/** Whether the bot takes 1 point now instead of playing on for the chance of 2. */
export const acceptsResignation = (engine: Engine, state: GameState, bot: 0 | 1): boolean =>
  engine.value(state, bot, 0) <= 1;
