import type { Level } from '@opentavli/engine';
import {
  FOREVER,
  type AuditAction,
  type ChatContent,
  type ChatRefusal,
  type ClockSettings,
  type ErrorCode,
  type GameStatus,
  type Opponent,
  type Report,
  type SiteSettings,
} from '@opentavli/protocol';
import type { MatchFormat, RuleConfig, Variant } from '@opentavli/rules';
import { variantName, type Locale, type Messages, type TextKey } from '../i18n.ts';
import type { DiceProblem } from '../online/dice-check.ts';
import type { Route } from '../router.ts';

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

export const formatDateTime = (locale: Locale, iso: string): string =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(iso),
  );

/** When a mute or suspension ends. */
export const describeEnd = (t: Messages, locale: Locale, until: string): string =>
  until === FOREVER ? t.forever : t.untilDate(formatDateTime(locale, until));

const PHRASES = {
  hello: 'phraseHello',
  goodLuck: 'phraseGoodLuck',
  wellPlayed: 'phraseWellPlayed',
  niceRoll: 'phraseNiceRoll',
  thanks: 'phraseThanks',
  oneMoment: 'phraseOneMoment',
  sorry: 'phraseSorry',
  goodGame: 'phraseGoodGame',
  goodbye: 'phraseGoodbye',
} as const;
export const chatText = (t: Messages, content: ChatContent): string =>
  'text' in content ? content.text : t[PHRASES[content.phrase]];

const REFUSALS = {
  signIn: 'refusedSignIn',
  muted: 'refusedMuted',
  tooFast: 'refusedTooFast',
  off: 'refusedOff',
  textOff: 'refusedTextOff',
  closed: 'refusedClosed',
} as const;
export const describeRefusal = (t: Messages, reason: ChatRefusal): string => t[REFUSALS[reason]];

const REASONS = {
  chat: 'reasonChat',
  cheating: 'reasonCheating',
  name: 'reasonName',
  other: 'reasonOther',
  engine: 'reasonEngine',
} as const;
export const describeReason = (t: Messages, reason: Report['reason']): string => t[REASONS[reason]];

const AUDIT_ACTIONS = {
  mute: 'auditMute',
  unmute: 'auditUnmute',
  suspend: 'auditSuspend',
  unsuspend: 'auditUnsuspend',
  upholdReport: 'auditUphold',
  dismissReport: 'auditDismissReport',
  cancelTournament: 'auditCancelTournament',
  appoint: 'auditAppoint',
  dismiss: 'auditDismiss',
  appointAdmin: 'auditAppointAdmin',
  dismissAdmin: 'auditDismissAdmin',
  disable: 'auditDisable',
  enable: 'auditEnable',
  resetPassword: 'auditResetPassword',
  deleteAccount: 'auditDeleteAccount',
  settings: 'auditSettings',
  restart: 'auditRestart',
} as const;
export const describeAudit = (t: Messages, action: AuditAction): string => t[AUDIT_ACTIONS[action]];

const SETTINGS: Record<keyof SiteSettings, TextKey> = {
  signUps: 'setSignUps',
  onlinePlay: 'setOnlinePlay',
  guestPlay: 'setGuestPlay',
  chatText: 'setChatText',
  tournaments: 'setTournaments',
  announcement: 'announcement',
  operatorName: 'operatorName',
  operatorAddress: 'operatorAddress',
  operatorEmail: 'operatorEmail',
};
export const settingName = (t: Messages, name: keyof SiteSettings): string => t[SETTINGS[name]];
/** The note of an entry is what someone wrote, or the names of the settings that changed. */
export const describeNote = (t: Messages, action: AuditAction, note: string): string =>
  action === 'settings'
    ? note
        .split(', ')
        .map((name) => (name in SETTINGS ? settingName(t, name as keyof SiteSettings) : name))
        .join(', ')
    : note;

const STATUSES = {
  playing: 'gamePlaying',
  paused: 'pausedMatch',
  finished: 'gameFinished',
  unfinished: 'gameUnfinished',
} as const;
export const statusName = (t: Messages, status: GameStatus): string => t[STATUSES[status]];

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
  bankMs === null ? t.noTimeLimit : t.clockDetail(formatTime(bankMs), delayMs / 1000);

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
  suspended: 'errorSuspended',
  hasTournament: 'errorHasTournament',
  hostAway: 'errorHostAway',
  off: 'errorOff',
  disabled: 'errorDisabled',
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

/** The name of a page, or null for the start page. */
export function titleOf(t: Messages, route: Route): string | null {
  switch (route.page) {
    case 'home':
      return null;
    case 'player':
      return route.name;
    case 'lesson':
      return `${t.lesson}: ${variantName(t, route.variant)}`;
    default:
      return t[TITLES[route.page]];
  }
}

const TITLES: Record<Exclude<Route['page'], 'home' | 'player' | 'lesson'>, TextKey> = {
  account: 'account',
  community: 'community',
  confirm: 'confirmTitle',
  editor: 'editor',
  forgot: 'forgotPassword',
  games: 'myGames',
  history: 'historyTitle',
  import: 'importTitle',
  invite: 'invitePlayer',
  leaderboard: 'leaderboard',
  learn: 'learn',
  lobby: 'lobby',
  match: 'match',
  matchReplay: 'replay',
  admin: 'admin',
  adminGames: 'allGames',
  deviceGame: 'match',
  moderation: 'moderation',
  new: 'newMatch',
  notFound: 'pageNotFound',
  openings: 'openings',
  play: 'match',
  players: 'players',
  position: 'position',
  privacy: 'privacy',
  puzzles: 'puzzles',
  replay: 'replay',
  reset: 'resetTitle',
  rules: 'rules',
  signIn: 'signIn',
  signUp: 'signUp',
  tools: 'tools',
  tournament: 'tournament',
  tournaments: 'tournaments',
  verify: 'diceCheck',
  watch: 'watch',
};
