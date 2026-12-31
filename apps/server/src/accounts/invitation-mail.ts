import {
  APP_NAME,
  enabledRules,
  type ClockPreset,
  type HouseRule,
  type Locale,
  type MatchInfo,
} from '@opentavli/protocol';
import type { MatchFormat, Variant } from '@opentavli/rules';
import type { Mail } from './mail.ts';

interface Links {
  match: string;
  /** Where someone turns these emails off. */
  account: string;
}

/** The words for the terms of a match are those of the pages. */
interface Texts {
  subject: (host: string) => string;
  text: (name: string, host: string, terms: string, links: Links) => string;
  game: string;
  clock: string;
  houseRules: string;
  variants: Record<Variant, string>;
  tavli: string;
  singleGame: string;
  points: (n: number) => string;
  clocks: Record<ClockPreset, string>;
  noTimeLimit: string;
  time: (bank: string, seconds: number) => string;
  rated: string;
  casual: string;
  rules: Record<HouseRule, string>;
}

const TEXTS: Record<Locale, Texts> = {
  en: {
    subject: (host) => `${host} invites you to a match`,
    text: (name, host, terms, links) => `Hello ${name},

${host} invites you to a match on ${APP_NAME}:

${terms}

Open this link to answer and play:
${links.match}

The match can start while you are both on the site. The invitation is open for 24 hours.

You can turn off emails about invitations on the page of your account:
${links.account}`,
    game: 'Game',
    clock: 'Clock',
    houseRules: 'House rules',
    variants: { portes: 'Portes', plakoto: 'Plakoto', fevga: 'Fevga' },
    tavli: 'Tavli: Portes, Plakoto and Fevga in turn',
    singleGame: 'Single game',
    points: (n) => `${n} points`,
    clocks: {
      blitz: 'Blitz',
      rapid: 'Rapid',
      classic: 'Classic',
      long: 'Long',
      unlimited: 'Unlimited',
    },
    noTimeLimit: 'no time limit and not rated, to play over many days',
    time: (bank, seconds) => `${bank} per player, plus ${seconds} seconds for every turn`,
    rated: 'Rated',
    casual: 'Casual',
    rules: {
      allowHitAndRunInHome: 'Portes: a checker that hits in its own home board may move on',
      allowBearOffWhilePinnedInHome:
        'Plakoto: bearing off is allowed while one of your checkers is pinned in your home board',
      forbidStartQuadrantPrime: 'Fevga: no blocking all six points of your starting quarter',
      forbidPrimeBeforeFullStack:
        'Fevga: no six-point block directly in front of all 15 opposing checkers',
      replayDraw: 'Plakoto: a drawn game is played again in a tavli match',
    },
  },
  el: {
    subject: (host) => `Πρόσκληση σε αγώνα από: ${host}`,
    text: (name, host, terms, links) => `Γεια σου ${name},

έχεις πρόσκληση σε αγώνα στο ${APP_NAME} από: ${host}

${terms}

Άνοιξε αυτόν τον σύνδεσμο για να απαντήσεις και να παίξεις:
${links.match}

Ο αγώνας μπορεί να αρχίσει όσο είστε και οι δύο στη σελίδα. Η πρόσκληση ισχύει για 24 ώρες.

Μπορείς να απενεργοποιήσεις τα email για προσκλήσεις στη σελίδα του λογαριασμού σου:
${links.account}`,
    game: 'Παιχνίδι',
    clock: 'Χρόνος',
    houseRules: 'Κανόνες του σπιτιού',
    variants: { portes: 'Πόρτες', plakoto: 'Πλακωτό', fevga: 'Φεύγα' },
    tavli: 'Τάβλι: πόρτες, πλακωτό και φεύγα με τη σειρά',
    singleGame: 'Μία παρτίδα',
    points: (n) => `${n} πόντοι`,
    clocks: {
      blitz: 'Αστραπιαίο',
      rapid: 'Γρήγορο',
      classic: 'Κλασικό',
      long: 'Μεγάλη διάρκεια',
      unlimited: 'Απεριόριστος',
    },
    noTimeLimit: 'χωρίς όριο χρόνου και χωρίς βαθμολογία, για παιχνίδι πολλών ημερών',
    time: (bank, seconds) =>
      `${bank} για κάθε παίκτη και ${seconds} δευτερόλεπτα επιπλέον σε κάθε σειρά`,
    rated: 'Με βαθμολογία',
    casual: 'Φιλικός',
    rules: {
      allowHitAndRunInHome:
        'Πόρτες: το πούλι που χτυπά μέσα στη δική του περιοχή μπορεί να συνεχίσει',
      allowBearOffWhilePinnedInHome:
        'Πλακωτό: επιτρέπεται το μάζεμα όσο έχεις πλακωμένο πούλι στην περιοχή σου',
      forbidStartQuadrantPrime: 'Φεύγα: δεν κλείνεις και τις έξι θέσεις της αρχικής σου περιοχής',
      forbidPrimeBeforeFullStack:
        'Φεύγα: δεν κλείνεις έξι θέσεις ακριβώς μπροστά και από τα 15 πούλια του αντιπάλου',
      replayDraw: 'Πλακωτό: η ισόπαλη παρτίδα ξαναπαίζεται στον αγώνα τάβλι',
    },
  },
  de: {
    subject: (host) => `${host} lädt dich zu einem Match ein`,
    text: (name, host, terms, links) => `Hallo ${name},

${host} lädt dich zu einem Match auf ${APP_NAME} ein:

${terms}

Öffne diesen Link, um zu antworten und zu spielen:
${links.match}

Das Match kann beginnen, solange ihr beide auf der Seite seid. Die Einladung gilt 24 Stunden.

E-Mails über Einladungen kannst du auf der Seite deines Kontos ausschalten:
${links.account}`,
    game: 'Spiel',
    clock: 'Bedenkzeit',
    houseRules: 'Hausregeln',
    variants: { portes: 'Portes', plakoto: 'Plakoto', fevga: 'Fevga' },
    tavli: 'Tavli: Portes, Plakoto und Fevga im Wechsel',
    singleGame: 'Einzelne Partie',
    points: (n) => `${n} Punkte`,
    clocks: {
      blitz: 'Blitz',
      rapid: 'Schnell',
      classic: 'Klassisch',
      long: 'Lang',
      unlimited: 'Unbegrenzt',
    },
    noTimeLimit: 'ohne Zeitlimit und ohne Wertung, zum Spielen über viele Tage',
    time: (bank, seconds) => `${bank} für jede Seite, dazu ${seconds} Sekunden für jeden Zug`,
    rated: 'Gewertet',
    casual: 'Ungewertet',
    rules: {
      allowHitAndRunInHome: 'Portes: Ein Stein, der im eigenen Heimfeld schlägt, darf weiterziehen',
      allowBearOffWhilePinnedInHome:
        'Plakoto: Abtragen ist erlaubt, während einer deiner Steine in deinem Heimfeld festsitzt',
      forbidStartQuadrantPrime:
        'Fevga: Niemand darf alle sechs Felder des eigenen Startviertels halten',
      forbidPrimeBeforeFullStack:
        'Fevga: Keine Sechserreihe direkt vor allen 15 Steinen des Gegners',
      replayDraw: 'Plakoto: Eine unentschiedene Partie wird im Tavli-Match wiederholt',
    },
  },
  es: {
    subject: (host) => `${host} te invita a un encuentro`,
    text: (name, host, terms, links) => `Hola ${name},

${host} te invita a un encuentro en ${APP_NAME}:

${terms}

Abre este enlace para responder y jugar:
${links.match}

El encuentro puede empezar mientras los dos estéis en el sitio. La invitación es válida durante 24 horas.

Puedes desactivar los correos sobre invitaciones en la página de tu cuenta:
${links.account}`,
    game: 'Juego',
    clock: 'Reloj',
    houseRules: 'Reglas de la casa',
    variants: { portes: 'Portes', plakoto: 'Plakoto', fevga: 'Fevga' },
    tavli: 'Tavli: Portes, Plakoto y Fevga por turnos',
    singleGame: 'Una sola partida',
    points: (n) => `${n} puntos`,
    clocks: {
      blitz: 'Relámpago',
      rapid: 'Rápido',
      classic: 'Clásico',
      long: 'Largo',
      unlimited: 'Ilimitado',
    },
    noTimeLimit: 'sin límite de tiempo y sin puntuar, para jugar durante muchos días',
    time: (bank, seconds) => `${bank} por jugador, más ${seconds} segundos en cada turno`,
    rated: 'Puntuado',
    casual: 'Amistoso',
    rules: {
      allowHitAndRunInHome: 'Portes: una ficha que come en su propia casa puede seguir moviéndose',
      allowBearOffWhilePinnedInHome:
        'Plakoto: se pueden sacar fichas aunque una de las tuyas esté atrapada en tu casa',
      forbidStartQuadrantPrime:
        'Fevga: no se pueden ocupar las seis casillas del propio cuadrante de salida',
      forbidPrimeBeforeFullStack:
        'Fevga: no se puede cerrar un muro de seis casillas justo delante de las 15 fichas rivales',
      replayDraw: 'Plakoto: en un encuentro de tavli, una partida empatada se repite',
    },
  },
  it: {
    subject: (host) => `${host} ti invita a un incontro`,
    text: (name, host, terms, links) => `Ciao ${name},

${host} ti invita a un incontro su ${APP_NAME}:

${terms}

Apri questo link per rispondere e giocare:
${links.match}

L’incontro può iniziare quando siete entrambi sul sito. L’invito vale 24 ore.

Puoi disattivare le email sugli inviti nella pagina del tuo account:
${links.account}`,
    game: 'Gioco',
    clock: 'Tempo',
    houseRules: 'Regole della casa',
    variants: { portes: 'Portes', plakoto: 'Plakoto', fevga: 'Fevga' },
    tavli: 'Tavli: Portes, Plakoto e Fevga a turno',
    singleGame: 'Partita singola',
    points: (n) => `${n} punti`,
    clocks: {
      blitz: 'Lampo',
      rapid: 'Rapido',
      classic: 'Classico',
      long: 'Lungo',
      unlimited: 'Illimitato',
    },
    noTimeLimit: 'senza limiti di tempo e non classificato, per giocare in più giorni',
    time: (bank, seconds) => `${bank} a testa, più ${seconds} secondi per ogni turno`,
    rated: 'Classificato',
    casual: 'Amichevole',
    rules: {
      allowHitAndRunInHome:
        'Portes: una pedina che colpisce nella propria casa può continuare a muoversi',
      allowBearOffWhilePinnedInHome:
        'Plakoto: puoi portare fuori le pedine anche se una delle tue è bloccata nella tua casa',
      forbidStartQuadrantPrime:
        'Fevga: vietato occupare tutte le sei punte del proprio quadrante di partenza',
      forbidPrimeBeforeFullStack:
        'Fevga: vietato un muro di sei punte subito davanti a tutte le 15 pedine avversarie',
      replayDraw: 'Plakoto: in un incontro di tavli, una partita patta si rigioca',
    },
  },
  ro: {
    subject: (host) => `${host} te invită la un meci`,
    text: (name, host, terms, links) => `Salut ${name},

${host} te invită la un meci pe ${APP_NAME}:

${terms}

Deschide acest link ca să răspunzi și să joci:
${links.match}

Meciul poate începe cât timp sunteți amândoi pe site. Invitația este valabilă 24 de ore.

Poți dezactiva emailurile despre invitații pe pagina contului tău:
${links.account}`,
    game: 'Joc',
    clock: 'Ceas',
    houseRules: 'Regulile casei',
    variants: { portes: 'Portes', plakoto: 'Plakoto', fevga: 'Fevga' },
    tavli: 'Tavli: Portes, Plakoto și Fevga pe rând',
    singleGame: 'O singură partidă',
    points: (n) => `${n} puncte`,
    clocks: {
      blitz: 'Fulger',
      rapid: 'Rapid',
      classic: 'Clasic',
      long: 'Lung',
      unlimited: 'Nelimitat',
    },
    noTimeLimit: 'fără limită de timp și fără punctaj, pentru un joc de mai multe zile',
    time: (bank, seconds) =>
      `${bank} de fiecare jucător, plus ${seconds}${seconds < 20 ? '' : ' de'} secunde la fiecare tură`,
    rated: 'Cu punctaj',
    casual: 'Amical',
    rules: {
      allowHitAndRunInHome: 'Portes: un pul care lovește în propria casă poate muta mai departe',
      allowBearOffWhilePinnedInHome:
        'Plakoto: poți scoate puluri chiar dacă unul dintre ale tale este blocat în casa ta',
      forbidStartQuadrantPrime:
        'Fevga: nu ai voie să ocupi toate cele șase câmpuri din sfertul tău de start',
      forbidPrimeBeforeFullStack:
        'Fevga: nu ai voie să faci un zid de șase câmpuri chiar în fața tuturor celor 15 puluri adverse',
      replayDraw: 'Plakoto: într-un meci de tavli, o partidă egală se joacă din nou',
    },
  },
  fr: {
    subject: (host) => `${host} vous invite à un match`,
    text: (name, host, terms, links) => `Bonjour ${name},

${host} vous invite à un match sur ${APP_NAME} :

${terms}

Ouvrez ce lien pour répondre et jouer :
${links.match}

Le match peut commencer quand vous êtes tous les deux sur le site. L’invitation est valable 24 heures.

Vous pouvez désactiver les e-mails d’invitation sur la page de votre compte :
${links.account}`,
    game: 'Jeu',
    clock: 'Temps',
    houseRules: 'Règles maison',
    variants: { portes: 'Portes', plakoto: 'Plakoto', fevga: 'Fevga' },
    tavli: 'Tavli : Portes, Plakoto et Fevga à tour de rôle',
    singleGame: 'Une seule partie',
    points: (n) => `${n} points`,
    clocks: {
      blitz: 'Éclair',
      rapid: 'Rapide',
      classic: 'Classique',
      long: 'Long',
      unlimited: 'Illimité',
    },
    noTimeLimit: 'sans limite de temps et non classé, pour jouer sur plusieurs jours',
    time: (bank, seconds) => `${bank} par joueur, plus ${seconds} secondes à chaque tour`,
    rated: 'Classé',
    casual: 'Amical',
    rules: {
      allowHitAndRunInHome:
        'Portes : un pion qui frappe dans son propre jan intérieur peut continuer à avancer',
      allowBearOffWhilePinnedInHome:
        'Plakoto : la sortie est permise même si un de vos pions est bloqué dans votre jan intérieur',
      forbidStartQuadrantPrime:
        'Fevga : interdit de bloquer les six flèches de votre quart de départ',
      forbidPrimeBeforeFullStack:
        'Fevga : pas de mur de six flèches juste devant les 15 pions adverses',
      replayDraw: 'Plakoto : une partie nulle est rejouée dans un match de tavli',
    },
  },
};

const describeFormat = (t: Texts, format: MatchFormat): string => {
  const name = format.type === 'tavli' ? t.tavli : t.variants[format.variant];
  return `${name}, ${format.type === 'game' ? t.singleGame : t.points(format.target)}`;
};

function describeClock(t: Texts, { clock, clockSettings: { bankMs, delayMs } }: MatchInfo): string {
  if (bankMs === null) return `${t.clocks[clock]}, ${t.noTimeLimit}`;
  const seconds = Math.ceil(bankMs / 1000);
  const bank = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  return `${t.clocks[clock]}, ${t.time(bank, delayMs / 1000)}`;
}

export function writeInvitation(
  locale: Locale,
  user: { name: string; email: string },
  host: string,
  match: MatchInfo,
  links: Links,
): Mail {
  const t = TEXTS[locale];
  const rules = enabledRules(match.format, match.config);
  const terms = [
    `${t.game}: ${describeFormat(t, match.format)}`,
    `${t.clock}: ${describeClock(t, match)}`,
    match.rated ? t.rated : t.casual,
    ...(rules.length > 0 ? [`${t.houseRules}:`, ...rules.map((rule) => `  ${t.rules[rule]}`)] : []),
  ];
  return {
    to: user.email,
    subject: t.subject(host),
    text: t.text(user.name, host, terms.map((line) => `  ${line}`).join('\n'), links),
  };
}
