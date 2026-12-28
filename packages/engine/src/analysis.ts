import { applyTurn, encode } from '@opentavli/rules';
import type { Dice, GameState, Player, Turn } from '@opentavli/rules';
import type { Engine, RankedTurn, SearchSettings } from './search.ts';

export const ANALYSIS_SETTINGS: SearchSettings = { depth: 1, candidates: 8 };

/** What was played: `forced` when there was nothing to decide. */
export type Verdict = 'forced' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

/** From how many lost points a turn gets each verdict, the worst first. */
export const VERDICT_LIMITS = [
  ['blunder', 0.2],
  ['mistake', 0.1],
  ['inaccuracy', 0.05],
] as const;

export interface PlayedTurn {
  before: GameState;
  dice: Dice;
  steps: Turn;
}

export interface TurnOption {
  steps: Turn;
  /** The points that the player wins on average after this turn. An estimate. */
  equity: number;
  /** Whether this is the turn that was played, perhaps with its steps in another order. */
  played: boolean;
}

export interface TurnAnalysis {
  player: Player;
  verdict: Verdict;
  /** The points that the turn gave away compared with the best one found. */
  loss: number;
  /** How much better the roll was than the average roll, in points. */
  luck: number;
  /** The best turns, best first, and the played one wherever it ranks. */
  options: TurnOption[];
}

/** The best turns for a roll, without those that were only judged at first sight. */
export const bestTurns = (engine: Engine, state: GameState, dice: Dice): RankedTurn[] =>
  engine.rank(state, dice, ANALYSIS_SETTINGS).filter((turn) => turn.searched);

export function analyseTurn(engine: Engine, { before, dice, steps }: PlayedTurn): TurnAnalysis {
  const player = before.turn;
  const after = applyTurn(before, dice, steps);
  const ranked = engine.rank(before, dice, ANALYSIS_SETTINGS, after);
  const reached = encode(after);
  const options = ranked
    .filter((turn) => turn.searched)
    .map((turn) => ({
      steps: turn.steps,
      equity: turn.equity,
      played: encode(turn.state) === reached,
    }));
  const best = options[0]?.equity ?? 0;
  const loss = best - (options.find((option) => option.played)?.equity ?? best);
  // Both sides of the comparison use the same quick estimate.
  const [quick] = engine.rank(before, dice, { depth: 0, candidates: 1 });
  const luck = (quick?.equity ?? 0) - engine.value(before, player, 1);
  const verdict =
    ranked.length < 2
      ? 'forced'
      : (VERDICT_LIMITS.find(([, limit]) => loss >= limit)?.[0] ?? 'good');
  return { player, verdict, loss, luck, options };
}

export interface PlayerSummary {
  /** Turns with a choice. */
  decisions: number;
  /** All points given away, and the average for each decision. */
  loss: number;
  averageLoss: number;
  /** The sum of the luck of all rolls. */
  luck: number;
  verdicts: Record<Verdict, number>;
}

export function summarise(turns: readonly TurnAnalysis[], player: Player): PlayerSummary {
  const own = turns.filter((turn) => turn.player === player);
  const verdicts = { forced: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
  for (const { verdict } of own) verdicts[verdict]++;
  const decisions = own.length - verdicts.forced;
  const loss = own.reduce((sum, turn) => sum + turn.loss, 0);
  return {
    decisions,
    loss,
    averageLoss: decisions === 0 ? 0 : loss / decisions,
    luck: own.reduce((sum, turn) => sum + turn.luck, 0),
    verdicts,
  };
}
