import type { MatchFormat } from '@opentavli/rules';

export const CLOCK_PRESETS = ['blitz', 'rapid', 'classic', 'long', 'unlimited'] as const;
export type ClockPreset = (typeof CLOCK_PRESETS)[number];

/** Tournaments pair players again and again, so their matches must end soon. */
export const TOURNAMENT_CLOCKS = ['blitz', 'rapid', 'classic'] as const;

/** A time bank for the whole match, and free time at the start of every turn. */
export interface ClockSettings {
  /** Null in a match without a time limit. */
  bankMs: number | null;
  delayMs: number;
  /** Extra time before the clock starts in a new game. */
  pauseMs: number;
}

const PER_POINT: Record<
  (typeof TOURNAMENT_CLOCKS)[number],
  { bankSeconds: number; delaySeconds: number }
> = {
  blitz: { bankSeconds: 45, delaySeconds: 8 },
  rapid: { bankSeconds: 90, delaySeconds: 12 },
  classic: { bankSeconds: 180, delaySeconds: 20 },
};
/** For every match, however long it is. */
const LONG_BANK_MS = 25 * 60 * 1000;

/** A single game can be worth 2 points, so it gets the time of a match to 2. */
export function clockFor(preset: ClockPreset, format: MatchFormat): ClockSettings {
  const pauseMs = 8000;
  if (preset === 'unlimited') return { bankMs: null, delayMs: 0, pauseMs };
  if (preset === 'long') return { bankMs: LONG_BANK_MS, delayMs: 20_000, pauseMs };
  const { bankSeconds, delaySeconds } = PER_POINT[preset];
  const points = format.type === 'game' ? 2 : format.target;
  return { bankMs: bankSeconds * points * 1000, delayMs: delaySeconds * 1000, pauseMs };
}

/** How many more minutes a player can ask for. Both players get them. */
export const EXTRA_MINUTES = [2, 5, 10] as const;

/** A paused match, or one without a time limit, ends without a result after this time. */
export const KEEP_DORMANT_DAYS = 90;
