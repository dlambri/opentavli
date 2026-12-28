import type { Player, Variant } from '@opentavli/rules';
import { createContext, use } from 'react';

const players = ['White', 'Black'] as const;
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const en = {
  tagline: 'Free tavli for everyone: Portes, Plakoto and Fevga.',
  portes: 'Portes',
  plakoto: 'Plakoto',
  fevga: 'Fevga',
  player: (player: Player): string => players[player],

  newMatch: 'New match',
  setupIntro: 'Two players on this device.',
  game: 'Game',
  tavliMatch: 'Tavli: Portes, Plakoto and Fevga in turn',
  length: 'Length',
  singleGame: 'Single game',
  pointsMatch: (points: number): string => `${points} points`,
  houseRules: 'House rules',
  allowHitAndRunInHome: 'Portes: a checker that hits in its own home board may move on',
  allowBearOffWhilePinnedInHome:
    'Plakoto: bearing off is allowed while one of your checkers is pinned in your home board',
  replayDraw: 'Plakoto: a drawn game is played again in a tavli match',
  forbidStartQuadrantPrime: 'Fevga: no blocking all six points of your starting quarter',
  forbidPrimeBeforeFullStack:
    'Fevga: no six-point block directly in front of all 15 opposing checkers',
  start: 'Start',

  matchFormat: (points: number): string => `First to ${points}`,
  gameNumber: (n: number): string => `Game ${n}`,
  score: 'Score',
  points: (n: number): string => count(n, 'point', 'points'),
  toMove: 'to move',

  rollToStart: 'Roll to start',
  rollDice: 'Roll dice',
  confirm: 'Confirm',
  pass: 'Pass',
  nextGame: 'Next game',
  undo: 'Undo',
  leave: 'Leave match',
  leaveQuestion: 'Leave this match? It will be lost.',
  cancel: 'Cancel',
  close: 'Close',

  dice: 'Dice',
  die: (value: number, used: boolean): string => (used ? `${value}, used` : String(value)),
  localDice: 'Dice are rolled by this browser, so the server cannot verify them.',

  whoStarts: 'Roll one die each to see who starts.',
  openingTie: (die: number): string => `Both rolled ${die}. Roll again.`,
  openingWon: (white: number, black: number, starter: Player): string =>
    `White rolled ${white}, Black rolled ${black}. ${players[starter]} starts.`,
  toRoll: (player: Player): string => `${players[player]} to roll.`,
  rolled: (player: Player, a: number, b: number): string =>
    `${players[player]} rolled ${a} and ${b}.`,
  noMove: 'There is no legal move.',
  confirmOrUndo: 'Confirm or undo.',
  played: (player: Player, moves: string): string => `${players[player]}: ${moves}.`,
  passed: 'pass',
  bar: 'bar',
  off: 'off',
  step: (from: string, to: string): string => `${from} to ${to}`,
  hits: 'hit',
  pins: 'pin',
  wonByBearingOff: (player: Player, points: number): string =>
    `${players[player]} wins ${count(points, 'point', 'points')}.`,
  wonByMana: (player: Player): string => `${players[player]} wins 2 points by pinning the mother.`,
  drawn: 'Both mothers are pinned. The game is a draw.',
  wonMatch: (player: Player, own: number, other: number): string =>
    `${players[player]} wins the match ${own}-${other}.`,

  board: 'Board',
  boardHelp:
    'Arrow keys move between points. Enter or Space picks up a checker and puts it down. Escape cancels, U undoes, and R rolls or confirms.',
  boardNumbers: 'Points are numbered from the side of the player to move.',
  pointLabel: (point: number, content: string): string => `Point ${point}: ${content}`,
  barLabel: (content: string): string => `Bar: ${content}`,
  trayLabel: (player: Player, n: number): string => `${players[player]} borne off: ${n}`,
  empty: 'empty',
  checkers: (player: Player, n: number): string => `${n} ${players[player]}`,
  pinned: (content: string): string => `${content}, pinned`,
  selected: 'picked up',
  canMove: 'can move',
  destination: 'can move here',
  lastMove: 'last move',
  home: 'home',

  positionText: 'Position as text',
  positionOf: (player: Player, places: string): string => `${players[player]}: ${places}.`,
  atPoint: (n: number, point: number): string => `${n} on ${point}`,
  onBar: (n: number): string => `${n} on the bar`,
  borneOff: (n: number): string => `${n} borne off`,
  moves: 'Moves',
  noMoves: 'No moves yet.',

  settings: 'Settings',
  language: 'Language',
  theme: 'Theme',
  themeAuto: 'Same as device',
  themeLight: 'Light',
  themeDark: 'Dark',
  boardTheme: 'Board',
  boardOlive: 'Olive wood',
  boardAegean: 'Aegean',
  boardContrast: 'High contrast',
  sound: 'Sound',
  reduceMotion: 'Reduce motion',
  flipBoard: 'Flip board',
};

export type Messages = typeof en;
export type TextKey = {
  [K in keyof Messages]: Messages[K] extends string ? K : never;
}[keyof Messages];

const playersEl = ['Λευκά', 'Μαύρα'] as const;
const pointsEl = (n: number) => count(n, 'πόντο', 'πόντους');

const el: Messages = {
  tagline: 'Δωρεάν τάβλι για όλους: πόρτες, πλακωτό και φεύγα.',
  portes: 'Πόρτες',
  plakoto: 'Πλακωτό',
  fevga: 'Φεύγα',
  player: (player) => playersEl[player],

  newMatch: 'Νέος αγώνας',
  setupIntro: 'Δύο παίκτες σε αυτή τη συσκευή.',
  game: 'Παιχνίδι',
  tavliMatch: 'Τάβλι: πόρτες, πλακωτό και φεύγα με τη σειρά',
  length: 'Διάρκεια',
  singleGame: 'Μία παρτίδα',
  pointsMatch: (points) => `${points} πόντοι`,
  houseRules: 'Κανόνες του σπιτιού',
  allowHitAndRunInHome: 'Πόρτες: το πούλι που χτυπά μέσα στη δική του περιοχή μπορεί να συνεχίσει',
  allowBearOffWhilePinnedInHome:
    'Πλακωτό: επιτρέπεται το μάζεμα όσο έχεις πλακωμένο πούλι στην περιοχή σου',
  replayDraw: 'Πλακωτό: η ισόπαλη παρτίδα ξαναπαίζεται στον αγώνα τάβλι',
  forbidStartQuadrantPrime: 'Φεύγα: δεν κλείνεις και τις έξι θέσεις της αρχικής σου περιοχής',
  forbidPrimeBeforeFullStack:
    'Φεύγα: δεν κλείνεις έξι θέσεις ακριβώς μπροστά και από τα 15 πούλια του αντιπάλου',
  start: 'Έναρξη',

  matchFormat: (points) => `Στους ${points} πόντους`,
  gameNumber: (n) => `Παρτίδα ${n}`,
  score: 'Σκορ',
  points: (n) => count(n, 'πόντος', 'πόντοι'),
  toMove: 'παίζουν',

  rollToStart: 'Ζαριά για αρχή',
  rollDice: 'Ρίξε τα ζάρια',
  confirm: 'Επιβεβαίωση',
  pass: 'Πάσο',
  nextGame: 'Επόμενη παρτίδα',
  undo: 'Αναίρεση',
  leave: 'Έξοδος από τον αγώνα',
  leaveQuestion: 'Έξοδος από τον αγώνα; Ο αγώνας θα χαθεί.',
  cancel: 'Άκυρο',
  close: 'Κλείσιμο',

  dice: 'Ζάρια',
  die: (value, used) => (used ? `${value}, παίχτηκε` : String(value)),
  localDice:
    'Τα ζάρια τα ρίχνει αυτός ο περιηγητής, οπότε ο διακομιστής δεν μπορεί να τα επαληθεύσει.',

  whoStarts: 'Ρίξτε από ένα ζάρι για να δείτε ποιος αρχίζει.',
  openingTie: (die) => `Και οι δύο έφεραν ${die}. Ρίξτε ξανά.`,
  openingWon: (white, black, starter) =>
    `Τα Λευκά έφεραν ${white}, τα Μαύρα ${black}. Αρχίζουν τα ${playersEl[starter]}.`,
  toRoll: (player) => `Ρίχνουν τα ${playersEl[player]}.`,
  rolled: (player, a, b) => `Τα ${playersEl[player]} έφεραν ${a} και ${b}.`,
  noMove: 'Δεν υπάρχει νόμιμη κίνηση.',
  confirmOrUndo: 'Επιβεβαίωσε ή αναίρεσε.',
  played: (player, moves) => `${playersEl[player]}: ${moves}.`,
  passed: 'πάσο',
  bar: 'μπάρα',
  off: 'έξω',
  step: (from, to) => `${from} προς ${to}`,
  hits: 'χτύπημα',
  pins: 'πλάκωμα',
  wonByBearingOff: (player, points) => `Τα ${playersEl[player]} κερδίζουν ${pointsEl(points)}.`,
  wonByMana: (player) => `Τα ${playersEl[player]} κερδίζουν 2 πόντους πλακώνοντας τη μάνα.`,
  drawn: 'Και οι δύο μάνες είναι πλακωμένες. Η παρτίδα είναι ισόπαλη.',
  wonMatch: (player, own, other) =>
    `Τα ${playersEl[player]} κερδίζουν τον αγώνα με ${own}-${other}.`,

  board: 'Ταμπλό',
  boardHelp:
    'Τα βέλη αλλάζουν θέση. Με Enter ή κενό πιάνεις και αφήνεις ένα πούλι. Με Escape ακυρώνεις, με U αναιρείς και με R ρίχνεις ή επιβεβαιώνεις.',
  boardNumbers: 'Οι θέσεις αριθμούνται από την πλευρά του παίκτη που παίζει.',
  pointLabel: (point, content) => `Θέση ${point}: ${content}`,
  barLabel: (content) => `Μπάρα: ${content}`,
  trayLabel: (player, n) => `${playersEl[player]}, μαζεμένα: ${n}`,
  empty: 'κενή',
  checkers: (player, n) => `${n} ${playersEl[player]}`,
  pinned: (content) => `${content}, πλακωμένο`,
  selected: 'πιασμένο',
  canMove: 'μπορεί να παίξει',
  destination: 'μπορεί να πάει εδώ',
  lastMove: 'τελευταία κίνηση',
  home: 'περιοχή',

  positionText: 'Η θέση σε κείμενο',
  positionOf: (player, places) => `${playersEl[player]}: ${places}.`,
  atPoint: (n, point) => `${n} στο ${point}`,
  onBar: (n) => `${n} στην μπάρα`,
  borneOff: (n) => `${n} μαζεμένα`,
  moves: 'Κινήσεις',
  noMoves: 'Δεν έχει παιχτεί ακόμη κίνηση.',

  settings: 'Ρυθμίσεις',
  language: 'Γλώσσα',
  theme: 'Εμφάνιση',
  themeAuto: 'Όπως η συσκευή',
  themeLight: 'Φωτεινή',
  themeDark: 'Σκούρα',
  boardTheme: 'Ταμπλό',
  boardOlive: 'Ξύλο ελιάς',
  boardAegean: 'Αιγαίο',
  boardContrast: 'Υψηλή αντίθεση',
  sound: 'Ήχος',
  reduceMotion: 'Λιγότερη κίνηση',
  flipBoard: 'Αναστροφή ταμπλό',
};

export const catalogs = { en, el };
export type Locale = keyof typeof catalogs;
export const localeNames: Record<Locale, string> = { en: 'English', el: 'Ελληνικά' };

export const isLocale = (value: unknown): value is Locale =>
  typeof value === 'string' && Object.hasOwn(catalogs, value);

/** The first supported browser language, or English. */
export const pickLocale = (languages: readonly string[]): Locale =>
  languages.map((tag) => tag.toLowerCase().split('-')[0]).find(isLocale) ?? 'en';

export const variantName = (t: Messages, variant: Variant): string => t[variant];

export const LocaleContext = createContext<Locale>('en');

export function useMessages(): Messages {
  return catalogs[use(LocaleContext)];
}
