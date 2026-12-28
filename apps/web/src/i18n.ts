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
  where: 'Players',
  thisDevice: 'Two players on this device',
  online: 'Online, by sending a link to your opponent',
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
  createLink: 'Create link',
  clock: 'Clock',
  blitz: 'Blitz',
  rapid: 'Rapid',
  classic: 'Classic',
  clockDetail: (bank: string, seconds: number): string =>
    `${bank} per player, plus ${seconds} seconds for every turn`,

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
  onlineDice:
    'The dice come from secret numbers of both players and the server. They are published after the match, so that anyone can check the rolls.',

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
  wonPoints: (player: Player, points: number): string =>
    `${players[player]} wins ${count(points, 'point', 'points')}.`,
  wonByMana: (player: Player): string => `${players[player]} wins 2 points by pinning the mother.`,
  drawn: 'Both mothers are pinned. The game is a draw.',
  wonMatch: (player: Player, own: number, other: number): string =>
    `${players[player]} wins the match ${own}-${other}.`,
  wonWholeMatch: (player: Player): string => `${players[player]} wins the match.`,
  resigned: (player: Player): string => `${players[player]} resigned.`,
  outOfTime: (player: Player): string => `${players[player]} ran out of time.`,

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
  autoRoll: 'Roll automatically',
  autoConfirm: 'Confirm finished turns automatically',

  loading: 'Loading…',
  startPage: 'Start page',
  notFoundPage: 'This page does not exist.',
  sourceCode: 'Source code',
  errorInvalid: 'That is not possible.',
  errorNotFound: 'There is no match at this address.',
  errorFull: 'This match already has two players.',
  errorClosed: 'This invitation is no longer open.',
  errorNotAllowed: 'You are not a player in this match.',
  errorTooMany: 'Too many attempts. Please wait a while and try again.',
  errorUnavailable: 'The server cannot be reached. Please try again.',

  invited: 'You are invited to a match',
  join: 'Join match',
  inviteTitle: 'Invite your opponent',
  inviteText:
    'Send this link to your opponent. The match starts as soon as they join. The link works for 24 hours and for one opponent.',
  inviteLink: 'Link to the match',
  copy: 'Copy link',
  copied: 'Copied',
  withdrawInvitation: 'Withdraw invitation',
  waitingToJoin: 'Waiting for your opponent to join…',
  preparingDice: 'Both players are choosing their secret numbers for the dice…',
  exchangeBroken:
    'The server changed its published dice hash, so this browser did not take part. The match will be cancelled.',
  matchCancelled: 'The match was cancelled before it started.',

  you: 'you',
  offline: 'offline',
  opponentsTurn: 'Opponent’s turn',
  reconnecting: 'Connection lost. Reconnecting…',
  timeLeft: (time: string): string => `Time left: ${time}`,
  freeSeconds: (n: number): string => `+${n} s`,

  resign: 'Resign',
  resignTitle: 'What do you want to resign?',
  resignGame: (points: number): string => `The game, for ${count(points, 'point', 'points')}`,
  resignOffer: 'The game, for 1 point, if your opponent agrees',
  resignMatch: 'The whole match',
  offerWaiting: 'You offered to resign the game for 1 point.',
  withdraw: 'Withdraw',
  offerReceived: 'Your opponent offers to resign the game for 1 point.',
  accept: 'Accept',
  decline: 'Decline',

  rematch: 'Rematch',
  acceptRematch: 'Accept rematch',
  rematchOffered: 'Your opponent wants a rematch.',

  diceCheck: 'Dice check',
  diceCorrect: (n: number): string =>
    `${count(n, 'roll', 'rolls')} checked. Everything matches the published secret numbers.`,
  diceOwnSeed: 'Your own secret number was used.',
  diceWrong: 'The dice of this match are not correct:',
  diceDetails: 'See the details',
  backToMatch: 'Back to the match',
  verifyIntro:
    'This page repeated every calculation in your browser. Before the match, the server and both players each published a hash, which fixes a secret number without showing it. Every roll is calculated from the three secret numbers, so nobody could choose the rolls alone.',
  verifyLimit:
    'The server knows all three secret numbers during the match, so it could work out future rolls. It cannot change them. You have to trust that it does not reveal them to anyone.',
  secrets: 'Secret numbers and hashes',
  matchId: 'Match',
  protocolVersion: 'Version of the calculation',
  server: 'Server',
  secretNumber: 'Secret number',
  hash: 'Hash',
  rolls: 'Rolls',
  rollNumber: 'Roll',
  rollType: 'For',
  openingRoll: 'opening',
  turnRoll: 'turn',
  check: 'Check',
  correct: 'correct',
  wrong: 'wrong',
  problemVersion: 'This browser does not know this version of the calculation.',
  problemMalformed: 'The published numbers are damaged.',
  problemServerHash: 'The secret number of the server does not fit its hash.',
  problemClientHash: (player: Player): string =>
    `The secret number of ${players[player]} does not fit its hash.`,
  problemOwnSeed: 'Your own secret number was not used.',
  problemSequence: (n: number): string => `Roll ${n} is out of order.`,
  problemRoll: (n: number): string => `Roll ${n} does not follow from the secret numbers.`,
  problemHashesChanged: 'The published hashes are not the ones from before the match.',
  problemRollsDiffer: 'The published rolls are not the ones that were played.',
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
  where: 'Παίκτες',
  thisDevice: 'Δύο παίκτες σε αυτή τη συσκευή',
  online: 'Διαδικτυακά, στέλνοντας έναν σύνδεσμο στον αντίπαλο',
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
  createLink: 'Δημιουργία συνδέσμου',
  clock: 'Χρόνος',
  blitz: 'Αστραπιαίο',
  rapid: 'Γρήγορο',
  classic: 'Κλασικό',
  clockDetail: (bank, seconds) =>
    `${bank} για κάθε παίκτη και ${seconds} δευτερόλεπτα επιπλέον σε κάθε σειρά`,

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
  onlineDice:
    'Τα ζάρια βγαίνουν από μυστικούς αριθμούς των δύο παικτών και του διακομιστή. Δημοσιεύονται μετά τον αγώνα, ώστε ο καθένας να μπορεί να ελέγξει τις ζαριές.',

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
  wonPoints: (player, points) => `Τα ${playersEl[player]} κερδίζουν ${pointsEl(points)}.`,
  wonByMana: (player) => `Τα ${playersEl[player]} κερδίζουν 2 πόντους πλακώνοντας τη μάνα.`,
  drawn: 'Και οι δύο μάνες είναι πλακωμένες. Η παρτίδα είναι ισόπαλη.',
  wonMatch: (player, own, other) =>
    `Τα ${playersEl[player]} κερδίζουν τον αγώνα με ${own}-${other}.`,
  wonWholeMatch: (player) => `Τα ${playersEl[player]} κερδίζουν τον αγώνα.`,
  resigned: (player) => `Τα ${playersEl[player]} εγκατέλειψαν.`,
  outOfTime: (player) => `Τελείωσε ο χρόνος για τα ${playersEl[player]}.`,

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
  autoRoll: 'Αυτόματη ρίψη ζαριών',
  autoConfirm: 'Αυτόματη επιβεβαίωση όταν ολοκληρώνεται η κίνηση',

  loading: 'Φόρτωση…',
  startPage: 'Αρχική σελίδα',
  notFoundPage: 'Αυτή η σελίδα δεν υπάρχει.',
  sourceCode: 'Πηγαίος κώδικας',
  errorInvalid: 'Αυτό δεν γίνεται.',
  errorNotFound: 'Δεν υπάρχει αγώνας σε αυτή τη διεύθυνση.',
  errorFull: 'Αυτός ο αγώνας έχει ήδη δύο παίκτες.',
  errorClosed: 'Αυτή η πρόσκληση δεν ισχύει πια.',
  errorNotAllowed: 'Δεν παίζεις σε αυτόν τον αγώνα.',
  errorTooMany: 'Πάρα πολλές προσπάθειες. Περίμενε λίγο και δοκίμασε ξανά.',
  errorUnavailable: 'Δεν υπάρχει σύνδεση με τον διακομιστή. Δοκίμασε ξανά.',

  invited: 'Έχεις πρόσκληση για αγώνα',
  join: 'Συμμετοχή',
  inviteTitle: 'Κάλεσε τον αντίπαλό σου',
  inviteText:
    'Στείλε αυτόν τον σύνδεσμο στον αντίπαλό σου. Ο αγώνας αρχίζει μόλις μπει. Ο σύνδεσμος ισχύει για 24 ώρες και για έναν αντίπαλο.',
  inviteLink: 'Σύνδεσμος του αγώνα',
  copy: 'Αντιγραφή συνδέσμου',
  copied: 'Αντιγράφηκε',
  withdrawInvitation: 'Απόσυρση πρόσκλησης',
  waitingToJoin: 'Αναμονή για τον αντίπαλο…',
  preparingDice: 'Οι δύο παίκτες διαλέγουν τους μυστικούς αριθμούς τους για τα ζάρια…',
  exchangeBroken:
    'Ο διακομιστής άλλαξε την τιμή που είχε δημοσιεύσει για τα ζάρια, οπότε ο περιηγητής δεν συμμετείχε. Ο αγώνας θα ακυρωθεί.',
  matchCancelled: 'Ο αγώνας ακυρώθηκε πριν αρχίσει.',

  you: 'εσύ',
  offline: 'εκτός σύνδεσης',
  opponentsTurn: 'Παίζει ο αντίπαλος',
  reconnecting: 'Η σύνδεση χάθηκε. Γίνεται επανασύνδεση…',
  timeLeft: (time) => `Χρόνος που απομένει: ${time}`,
  freeSeconds: (n) => `+${n} δ`,

  resign: 'Εγκατάλειψη',
  resignTitle: 'Τι θέλεις να εγκαταλείψεις;',
  resignGame: (points) => `Την παρτίδα, για ${pointsEl(points)}`,
  resignOffer: 'Την παρτίδα, για 1 πόντο, αν συμφωνεί ο αντίπαλος',
  resignMatch: 'Ολόκληρο τον αγώνα',
  offerWaiting: 'Πρότεινες να εγκαταλείψεις την παρτίδα για 1 πόντο.',
  withdraw: 'Απόσυρση',
  offerReceived: 'Ο αντίπαλος προτείνει να εγκαταλείψει την παρτίδα για 1 πόντο.',
  accept: 'Αποδοχή',
  decline: 'Απόρριψη',

  rematch: 'Ρεβάνς',
  acceptRematch: 'Αποδοχή ρεβάνς',
  rematchOffered: 'Ο αντίπαλος θέλει ρεβάνς.',

  diceCheck: 'Έλεγχος ζαριών',
  diceCorrect: (n) =>
    `Έλεγχος σε ${count(n, 'ζαριά', 'ζαριές')}: όλα συμφωνούν με τους μυστικούς αριθμούς.`,
  diceOwnSeed: 'Χρησιμοποιήθηκε ο δικός σου μυστικός αριθμός.',
  diceWrong: 'Τα ζάρια αυτού του αγώνα δεν είναι σωστά:',
  diceDetails: 'Δες τις λεπτομέρειες',
  backToMatch: 'Πίσω στον αγώνα',
  verifyIntro:
    'Αυτή η σελίδα επανέλαβε όλους τους υπολογισμούς στον περιηγητή σου. Πριν από τον αγώνα, ο διακομιστής και οι δύο παίκτες δημοσίευσαν από μία τιμή κατακερματισμού, που δεσμεύει έναν μυστικό αριθμό χωρίς να τον δείχνει. Κάθε ζαριά υπολογίζεται από τους τρεις μυστικούς αριθμούς, οπότε κανείς δεν μπορούσε να διαλέξει μόνος του τις ζαριές.',
  verifyLimit:
    'Ο διακομιστής γνωρίζει και τους τρεις μυστικούς αριθμούς στη διάρκεια του αγώνα, άρα θα μπορούσε να υπολογίσει τις επόμενες ζαριές. Δεν μπορεί να τις αλλάξει. Πρέπει να εμπιστευτείς ότι δεν τις αποκαλύπτει σε κανέναν.',
  secrets: 'Μυστικοί αριθμοί και τιμές κατακερματισμού',
  matchId: 'Αγώνας',
  protocolVersion: 'Έκδοση του υπολογισμού',
  server: 'Διακομιστής',
  secretNumber: 'Μυστικός αριθμός',
  hash: 'Τιμή κατακερματισμού',
  rolls: 'Ζαριές',
  rollNumber: 'Ζαριά',
  rollType: 'Για',
  openingRoll: 'αρχή',
  turnRoll: 'σειρά',
  check: 'Έλεγχος',
  correct: 'σωστή',
  wrong: 'λάθος',
  problemVersion: 'Αυτός ο περιηγητής δεν γνωρίζει αυτή την έκδοση του υπολογισμού.',
  problemMalformed: 'Οι δημοσιευμένοι αριθμοί είναι κατεστραμμένοι.',
  problemServerHash: 'Ο μυστικός αριθμός του διακομιστή δεν ταιριάζει με την τιμή του.',
  problemClientHash: (player) =>
    `Ο μυστικός αριθμός για τα ${playersEl[player]} δεν ταιριάζει με την τιμή του.`,
  problemOwnSeed: 'Δεν χρησιμοποιήθηκε ο δικός σου μυστικός αριθμός.',
  problemSequence: (n) => `Η ζαριά ${n} είναι εκτός σειράς.`,
  problemRoll: (n) => `Η ζαριά ${n} δεν προκύπτει από τους μυστικούς αριθμούς.`,
  problemHashesChanged: 'Οι δημοσιευμένες τιμές δεν είναι αυτές πριν από τον αγώνα.',
  problemRollsDiffer: 'Οι δημοσιευμένες ζαριές δεν είναι αυτές που παίχτηκαν.',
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
