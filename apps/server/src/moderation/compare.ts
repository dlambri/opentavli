import { analyseTurn, Engine } from '@opentavli/engine';
import { isPlayAction, type LoggedAction } from '@opentavli/protocol';
import {
  applyAction,
  createPlay,
  VARIANTS,
  type MatchFormat,
  type RuleConfig,
} from '@opentavli/rules';

export interface PlayedMatch {
  format: MatchFormat;
  config: RuleConfig;
  actions: { at: number; action: LoggedAction }[];
}

/** How one player's choices compare with the engine's. */
export interface Comparison {
  decisions: number;
  agreed: number;
  loss: number;
  turns: number;
  seconds: number;
  squaredSeconds: number;
}

/** A turn counts as a decision only if the second-best choice is worse by this many points. */
const REAL_CHOICE = 0.02;

/** Compares every real choice of a match with the engine's first choice. Takes some seconds. */
export async function compareWithEngine({ format, config, actions }: PlayedMatch) {
  const engine = new Engine();
  await Promise.all(VARIANTS.map((variant) => engine.prepare(variant)));
  const empty = (): Comparison => ({
    decisions: 0,
    agreed: 0,
    loss: 0,
    turns: 0,
    seconds: 0,
    squaredSeconds: 0,
  });
  const players: [Comparison, Comparison] = [empty(), empty()];
  let play = createPlay(format, config);
  let rolledAt = 0;
  let pausedAt = 0;
  for (const { at, action } of actions) {
    if (!isPlayAction(action)) {
      // The time of a pause or a restart of the server says nothing about the player.
      if (action.type === 'resume') rolledAt += action.pausedMs;
      if (action.type === 'pause') pausedAt = at;
      if (action.type === 'continue') rolledAt += at - pausedAt;
      continue;
    }
    if (action.type === 'turn' && play.dice) {
      const { state, dice } = play;
      const { loss, options } = analyseTurn(engine, { before: state, dice, steps: action.steps });
      const [best, second] = options;
      if (best && second && best.equity - second.equity >= REAL_CHOICE) {
        const player = players[state.turn];
        const seconds = Math.max(0, at - rolledAt) / 1000;
        player.decisions++;
        if (best.played) player.agreed++;
        player.loss += loss;
        player.turns++;
        player.seconds += seconds;
        player.squaredSeconds += seconds * seconds;
      }
    }
    if (action.type === 'roll') rolledAt = at;
    play = applyAction(play, action);
  }
  return players;
}
