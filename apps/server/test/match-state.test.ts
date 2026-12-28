import type { ClockSettings, LoggedAction } from '@opentavli/protocol';
import { DEFAULT_CONFIG, legalTurns } from '@opentavli/rules';
import { describe, expect, it } from 'vitest';
import {
  applyEntry,
  clockDeadline,
  newMatchState,
  viewClock,
  type MatchState,
} from '../src/matches/match-state.ts';

const settings: ClockSettings = { bankMs: 60_000, delayMs: 5000, pauseMs: 8000 };
const apply = (state: MatchState, at: number, action: LoggedAction) =>
  applyEntry(state, settings, { key: null, at, action });

/** White has won the opening roll at time 0, so its clock starts at 8000. */
const started = apply(newMatchState({ type: 'tavli', target: 3 }, DEFAULT_CONFIG, settings), 0, {
  type: 'opening',
  dice: [6, 1],
});
function playTurn(state: MatchState, at: number): MatchState {
  const rolled = apply(state, at, { type: 'roll', dice: [3, 1] });
  const [steps = []] = legalTurns(rolled.play.state, [3, 1]);
  return apply(rolled, at, { type: 'turn', steps });
}

describe('match clocks', () => {
  it('start after the pause and first use the delay, then the bank', () => {
    expect(started.clock).toEqual({ banks: [60_000, 60_000], running: 0, startedAt: 8000 });
    expect(clockDeadline(started.clock, settings)).toBe(8000 + 5000 + 60_000);
    expect(viewClock(started.clock, 3000).elapsedMs).toBe(-5000);
  });

  it('charge nothing for a turn within the delay', () => {
    const next = playTurn(started, 13_000);
    expect(next.clock).toEqual({ banks: [60_000, 60_000], running: 1, startedAt: 13_000 });
  });

  it('charge only what goes beyond the delay', () => {
    const next = playTurn(started, 8000 + 5000 + 7000);
    expect(next.clock.banks).toEqual([53_000, 60_000]);
    const after = playTurn(next, next.clock.startedAt + 6000);
    expect(after.clock.banks).toEqual([53_000, 59_000]);
  });

  it('keep running while a resignation offer is pending', () => {
    const offered = apply(started, 20_000, { type: 'resign', player: 0, points: 1 });
    expect(offered.clock).toEqual(started.clock);
  });

  it('charge the running player when a game ends, and pause before the next', () => {
    const over = apply(started, 15_000, { type: 'resign', player: 1, points: 2 });
    expect(over.clock).toMatchObject({ banks: [58_000, 60_000], running: null });
    expect(clockDeadline(over.clock, settings)).toBeNull();
    const next = apply(over, 15_000, { type: 'next' });
    expect(next.clock).toMatchObject({ running: 0, startedAt: 23_000 });
  });

  it('do not count the time a server was down', () => {
    const resumed = apply(started, 100_000, { type: 'resume', pausedMs: 90_000 });
    expect(resumed.play).toBe(started.play);
    expect(viewClock(resumed.clock, 100_000).elapsedMs).toBe(2000);
  });
});
