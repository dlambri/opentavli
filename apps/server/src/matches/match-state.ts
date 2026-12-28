import type { ClockSettings, ClockView, LoggedAction } from '@opentavli/protocol';
import {
  applyAction,
  createPlay,
  type MatchFormat,
  type MatchPlay,
  type Player,
  type RuleConfig,
} from '@opentavli/rules';

export interface LogEntry {
  key: string | null;
  /** Milliseconds since 1970. */
  at: number;
  action: LoggedAction;
}

export interface Clock {
  /** Time left in each player's bank at the start of the running turn. */
  banks: readonly [number, number];
  running: Player | null;
  /** When the running turn began. It can lie ahead, during the pause before a game. */
  startedAt: number;
}

export interface MatchState {
  play: MatchPlay;
  clock: Clock;
}

export function newMatchState(
  format: MatchFormat,
  config: RuleConfig,
  { bankMs }: ClockSettings,
): MatchState {
  return {
    play: createPlay(format, config),
    clock: { banks: [bankMs, bankMs], running: null, startedAt: 0 },
  };
}

function stopClock(clock: Clock, settings: ClockSettings, at: number): Clock {
  if (clock.running === null) return clock;
  const used = Math.max(0, at - clock.startedAt - settings.delayMs);
  const left = Math.max(0, clock.banks[clock.running] - used);
  return {
    banks: clock.running === 0 ? [left, clock.banks[1]] : [clock.banks[0], left],
    running: null,
    startedAt: at,
  };
}

/** Applies one logged action to the game and the clocks. Throws a RulesError if not allowed. */
export function applyEntry(
  { play, clock }: MatchState,
  settings: ClockSettings,
  { action, at }: LogEntry,
): MatchState {
  if (action.type === 'resume') {
    return { play, clock: { ...clock, startedAt: clock.startedAt + action.pausedMs } };
  }
  const next = applyAction(play, action);
  const over = next.phase === 'gameOver' || next.phase === 'matchOver';
  if (over) return { play: next, clock: stopClock(clock, settings, at) };
  if (action.type === 'turn') {
    const stopped = stopClock(clock, settings, at);
    return { play: next, clock: { ...stopped, running: next.state.turn } };
  }
  if (next.phase === 'roll' && (play.phase === 'opening' || play.phase === 'gameOver')) {
    const running = next.state.turn;
    return { play: next, clock: { ...clock, running, startedAt: at + settings.pauseMs } };
  }
  return { play: next, clock };
}

/** When the running player loses on time, or null while no clock runs. */
export const clockDeadline = ({ banks, running, startedAt }: Clock, { delayMs }: ClockSettings) =>
  running === null ? null : startedAt + delayMs + banks[running];

export const viewClock = ({ banks, running, startedAt }: Clock, now: number): ClockView => ({
  banks: [...banks],
  running,
  elapsedMs: running === null ? 0 : now - startedAt,
});
