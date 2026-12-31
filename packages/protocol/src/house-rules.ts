import type { MatchFormat, RuleConfig, Variant } from '@opentavli/rules';

export const RULE_KEYS = [
  'allowHitAndRunInHome',
  'allowBearOffWhilePinnedInHome',
  'forbidStartQuadrantPrime',
  'forbidPrimeBeforeFullStack',
] as const;

const RULE_VARIANTS: Record<(typeof RULE_KEYS)[number], Variant> = {
  allowHitAndRunInHome: 'portes',
  allowBearOffWhilePinnedInHome: 'plakoto',
  forbidStartQuadrantPrime: 'fevga',
  forbidPrimeBeforeFullStack: 'fevga',
};

/** A house rule that needs a name in every language. */
export type HouseRule = (typeof RULE_KEYS)[number] | 'replayDraw';

/** The house rules that are switched on and matter in this format. */
export const enabledRules = (format: MatchFormat, config: RuleConfig): HouseRule[] => [
  ...RULE_KEYS.filter(
    (key) => config[key] && (format.type === 'tavli' || format.variant === RULE_VARIANTS[key]),
  ),
  ...(config.afterDraw === 'replay' && format.type === 'tavli' ? (['replayDraw'] as const) : []),
];
