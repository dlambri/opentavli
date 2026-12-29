import type { MatchFormat } from '@opentavli/rules';

/** Few choices, so that people who look for an opponent find each other. */
export const QUICK_FORMATS: readonly [MatchFormat, ...MatchFormat[]] = [
  { type: 'tavli', target: 5 },
  { type: 'variant', variant: 'portes', target: 3 },
  { type: 'variant', variant: 'plakoto', target: 3 },
  { type: 'variant', variant: 'fevga', target: 3 },
];
