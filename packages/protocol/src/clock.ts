import type { MatchFormat } from '@opentavli/rules';

export const CLOCK_PRESETS = ['blitz', 'rapid', 'classic'] as const;
export type ClockPreset = (typeof CLOCK_PRESETS)[number];

/** A time bank for the whole match, and free time at the start of every turn. */
export interface ClockSettings {
  bankMs: number;
  delayMs: number;
  /** Extra time before the clock starts in a new game. */
  pauseMs: number;
}

const PER_POINT: Record<ClockPreset, { bankSeconds: number; delaySeconds: number }> = {
  blitz: { bankSeconds: 45, delaySeconds: 8 },
  rapid: { bankSeconds: 90, delaySeconds: 12 },
  classic: { bankSeconds: 180, delaySeconds: 20 },
};

/** A single game can be worth 2 points, so it gets the time of a match to 2. */
export function clockFor(preset: ClockPreset, format: MatchFormat): ClockSettings {
  const { bankSeconds, delaySeconds } = PER_POINT[preset];
  const points = format.type === 'game' ? 2 : format.target;
  return { bankMs: bankSeconds * points * 1000, delayMs: delaySeconds * 1000, pauseMs: 8000 };
}
