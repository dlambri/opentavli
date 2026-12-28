import type { Level } from '@opentavli/engine';
import type { ClockSettings, ErrorCode, Opponent } from '@opentavli/protocol';
import type { MatchFormat, RuleConfig, Variant } from '@opentavli/rules';
import { variantName, type Locale, type Messages, type TextKey } from '../i18n.ts';
import type { DiceProblem } from '../online/dice-check.ts';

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

/** The house rules that are switched on and matter in this format, in words. */
export const enabledRules = (t: Messages, format: MatchFormat, config: RuleConfig): string[] => [
  ...RULE_KEYS.filter(
    (key) => config[key] && (format.type === 'tavli' || format.variant === RULE_VARIANTS[key]),
  ).map((key) => t[key]),
  ...(config.afterDraw === 'replay' && format.type === 'tavli' ? [t.replayDraw] : []),
];

export function describeFormat(t: Messages, format: MatchFormat): string {
  const name = format.type === 'tavli' ? t.tavliMatch : variantName(t, format.variant);
  const length = format.type === 'game' ? t.singleGame : t.pointsMatch(format.target);
  return `${name}, ${length}`;
}

/** The name of an opponent, for places that only take plain text. */
export const opponentName = (t: Messages, { kind, name }: Opponent): string =>
  name ?? (kind === 'guest' ? t.guest : t.deletedPlayer);

export const formatDate = (locale: Locale, iso: string): string =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(iso));

export const levelName = (t: Messages, level: Level): string => t[`level${level}`];

export const formatPoints = (points: number): string => points.toFixed(2);
export const formatSignedPoints = (points: number): string => {
  const text = formatPoints(Math.abs(points));
  return Number(text) === 0 ? text : `${points < 0 ? '−' : '+'}${text}`;
};

export function formatTime(ms: number): string {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export const describeClock = (t: Messages, { bankMs, delayMs }: ClockSettings): string =>
  t.clockDetail(formatTime(bankMs), delayMs / 1000);

const ERRORS: Record<ErrorCode, TextKey> = {
  invalid: 'errorInvalid',
  notFound: 'errorNotFound',
  full: 'errorFull',
  closed: 'errorClosed',
  notAllowed: 'errorNotAllowed',
  tooMany: 'errorTooMany',
  unavailable: 'errorUnavailable',
  signIn: 'errorSignIn',
  wrongLogin: 'errorWrongLogin',
  confirmEmail: 'errorConfirmEmail',
  nameTaken: 'errorNameTaken',
  badLink: 'errorBadLink',
  noPlayer: 'errorNoPlayer',
  inMatch: 'errorInMatch',
};
export const describeError = (t: Messages, code: ErrorCode): string => t[ERRORS[code]];

export function describeProblem(t: Messages, problem: DiceProblem): string {
  switch (problem.type) {
    case 'unsupportedVersion':
      return t.problemVersion;
    case 'malformed':
      return t.problemMalformed;
    case 'serverHashMismatch':
      return t.problemServerHash;
    case 'clientHashMismatch':
      return t.problemClientHash(problem.slot);
    case 'ownSeedNotUsed':
      return t.problemOwnSeed;
    case 'rollOutOfSequence':
      return t.problemSequence(problem.position + 1);
    case 'rollMismatch':
      return t.problemRoll(problem.position + 1);
    case 'hashesChanged':
      return t.problemHashesChanged;
    case 'rollsDiffer':
      return t.problemRollsDiffer;
  }
}
