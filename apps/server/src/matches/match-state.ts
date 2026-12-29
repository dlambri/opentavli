import type { ClockAction, ClockSettings, ClockView, LoggedAction } from '@opentavli/protocol';
import { isPlayAction } from '@opentavli/protocol';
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
  /** When the players agreed to pause. Missing while they play. */
  pausedAt?: number;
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
    clock: { banks: [bankMs ?? 0, bankMs ?? 0], running: null, startedAt: 0 },
  };
}

function stopClock(clock: Clock, settings: ClockSettings, at: number): Clock {
  if (clock.running === null) return clock;
  const end = clock.pausedAt ?? at;
  const used = settings.bankMs === null ? 0 : Math.max(0, end - clock.startedAt - settings.delayMs);
  const left = Math.max(0, clock.banks[clock.running] - used);
  return {
    banks: clock.running === 0 ? [left, clock.banks[1]] : [clock.banks[0], left],
    running: null,
    startedAt: at,
  };
}

function moveClock(clock: Clock, action: ClockAction, at: number): Clock {
  switch (action.type) {
    case 'resume':
      return { ...clock, startedAt: clock.startedAt + action.pausedMs };
    case 'addTime':
      return { ...clock, banks: [clock.banks[0] + action.ms, clock.banks[1] + action.ms] };
    case 'pause':
      return { ...clock, pausedAt: at };
    case 'continue': {
      const { pausedAt = at, ...rest } = clock;
      return { ...rest, startedAt: rest.startedAt + at - pausedAt };
    }
  }
}

/** Applies one logged action to the game and the clocks. Throws a RulesError if not allowed. */
export function applyEntry(
  { play, clock }: MatchState,
  settings: ClockSettings,
  { action, at }: LogEntry,
): MatchState {
  if (!isPlayAction(action)) return { play, clock: moveClock(clock, action, at) };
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
export const clockDeadline = (
  { banks, running, startedAt, pausedAt }: Clock,
  { bankMs, delayMs }: ClockSettings,
) =>
  running === null || bankMs === null || pausedAt !== undefined
    ? null
    : startedAt + delayMs + banks[running];

/** A paused clock shows what is left, and stands still. */
export function viewClock(clock: Clock, settings: ClockSettings, now: number): ClockView {
  const { banks, running, startedAt, pausedAt } = clock;
  if (pausedAt !== undefined) {
    return { banks: [...stopClock(clock, settings, now).banks], running: null, elapsedMs: 0 };
  }
  return { banks: [...banks], running, elapsedMs: running === null ? 0 : now - startedAt };
}
