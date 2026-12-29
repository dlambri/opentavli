import {
  DEFAULT_CONFIG,
  initialState,
  type Dice,
  type GameState,
  type RuleConfig,
  type Turn,
  type Variant,
} from '@opentavli/rules';
import { setUp } from '../game/edit.ts';
import type { Locale } from '../i18n.ts';

/** A position that shows a rule. White is to move. */
export interface Example {
  state: GameState;
  dice?: Dice;
  /** Steps of an allowed turn. */
  allowed?: Turn;
  /** Steps that no allowed turn has together. */
  forbidden?: Turn;
}

const start = (variant: Variant, config: Partial<RuleConfig> = {}): GameState =>
  initialState(variant, { ...DEFAULT_CONFIG, ...config }, 0);
/** Steps such as "8/5 6/5", with the dice they use. Bearing off names no die. */
const steps = (text: string, ...dice: number[]): Turn =>
  text.split(' ').map((step, i) => {
    const [from = 0, to = 0] = step.split('/').map(Number);
    return { from, to, die: dice[i] ?? from - to };
  });

const portes = start('portes');
const plakoto = start('plakoto');
const fevga = start('fevga');

/** The rules by game, in the order of the page. Some need no picture. */
export const RULES = {
  shared: {
    goal: null,
    dice: {
      // From 22, both dice can be played alone, but not one after the other.
      state: setUp(portes, { 22: 1, 2: 2, 1: 3 }, { 14: 2, 6: 5, 5: 4, 4: 4 }),
      dice: [6, 5],
      allowed: steps('22/16'),
      forbidden: steps('22/17'),
    },
    path: {
      state: setUp(portes, { 24: 1, 13: 5, 8: 4, 6: 5 }, { 13: 5, 8: 3, 7: 2, 6: 5 }),
      dice: [6, 4],
      allowed: steps('24/20 20/14'),
      forbidden: steps('24/18'),
    },
    bearOff: {
      state: setUp(portes, { 6: 2, 5: 3, 4: 3, 3: 3, 2: 2, 1: 2 }, { 6: 5, 5: 5, 4: 5 }),
      dice: [6, 5],
      allowed: steps('6/0 5/0'),
    },
    highest: {
      state: setUp(portes, { 4: 2, 3: 1, 2: 2, 1: 1 }, { 6: 2, 5: 3, 3: 2 }),
      dice: [6, 5],
      allowed: steps('4/0 4/0', 6, 5),
    },
    score: { state: setUp(portes, { 2: 1, 1: 1 }, { 7: 1, 6: 5, 5: 5, 4: 4 }) },
    match: null,
  },
  portes: {
    portesStart: { state: portes },
    door: { state: portes, dice: [3, 1], allowed: steps('8/5 6/5') },
    hit: {
      state: setUp(portes, { 24: 2, 13: 5, 8: 3, 6: 5 }, { 24: 2, 21: 1, 13: 5, 8: 3, 6: 4 }),
      dice: [4, 2],
      allowed: steps('8/4 6/4'),
    },
    bar: {
      state: setUp(portes, { 25: 1, 24: 1, 13: 5, 8: 3, 6: 5 }, { 24: 2, 13: 4, 8: 3, 6: 4, 4: 2 }),
      dice: [4, 3],
      allowed: steps('25/22 13/9'),
      forbidden: steps('25/21'),
    },
    hitAndRun: {
      state: setUp(portes, { 24: 2, 13: 5, 8: 3, 6: 5 }, { 24: 2, 21: 1, 13: 5, 8: 3, 6: 4 }),
      dice: [4, 2],
      allowed: steps('8/4 4/2'),
    },
  },
  plakoto: {
    plakotoStart: { state: plakoto },
    pin: {
      state: setUp(plakoto, { 24: 10, 18: 3, 15: 2 }, { 24: 12, 17: 2, 13: 1 }),
      dice: [6, 3],
      allowed: steps('18/12 15/12'),
    },
    closed: {
      // The white checker on 10 lies under a black one.
      state: setUp(plakoto, { 24: 9, 16: 3, 13: 2, 10: 1 }, { 24: 12, 18: 2, 15: 1 }, [[10], []]),
      dice: [6, 3],
      allowed: steps('24/18 24/21'),
      forbidden: steps('16/10'),
    },
    mother: {
      state: setUp(plakoto, { 6: 4, 5: 3, 4: 4, 3: 4 }, { 24: 1, 12: 5, 11: 5, 10: 4 }),
      dice: [4, 2],
      allowed: steps('5/1'),
    },
    motherWaits: {
      state: setUp(plakoto, { 24: 3, 12: 6, 8: 5, 1: 1 }, { 24: 1, 16: 5, 12: 5, 7: 4 }, [
        [],
        [24],
      ]),
    },
    draw: {
      state: setUp(
        plakoto,
        { 24: 1, 12: 6, 8: 5, 5: 2, 1: 1 },
        { 24: 1, 16: 5, 14: 4, 7: 4, 1: 1 },
        [[24], [24]],
      ),
    },
    pinnedHome: {
      state: setUp(
        start('plakoto', { allowBearOffWhilePinnedInHome: false }),
        { 6: 4, 5: 4, 4: 4, 3: 1, 2: 2 },
        { 22: 1, 10: 5, 9: 5, 8: 4 },
        [[3], []],
      ),
      dice: [6, 5],
      allowed: steps('6/1'),
      forbidden: steps('6/0'),
    },
  },
  fevga: {
    fevgaStart: { state: fevga },
    first: {
      state: setUp(fevga, { 24: 14, 18: 1 }, { 24: 14, 15: 1 }),
      dice: [3, 2],
      allowed: steps('18/15 15/13'),
      forbidden: steps('24/21'),
    },
    single: {
      // Black's 18, 17 and 16 are White's 6, 5 and 4.
      state: setUp(fevga, { 24: 10, 11: 2, 9: 3 }, { 24: 11, 18: 1, 17: 1, 16: 2 }),
      dice: [5, 3],
      allowed: steps('11/8 8/3'),
      forbidden: steps('11/6'),
    },
    wall: {
      state: setUp(
        fevga,
        { 24: 5, 13: 2, 11: 2, 10: 2, 9: 2, 8: 1, 7: 1 },
        { 24: 11, 15: 2, 14: 2 },
      ),
      dice: [6, 1],
      allowed: steps('13/7 7/6'),
    },
    startQuarter: {
      // Black's 6 is White's 18, so the checker on 19 could not go on with the 1.
      state: setUp(
        fevga,
        { 24: 4, 23: 2, 22: 2, 21: 2, 20: 2, 9: 3 },
        { 24: 9, 14: 3, 13: 2, 6: 1 },
      ),
      dice: [5, 1],
      forbidden: steps('24/19'),
    },
    wallBeforeAll: {
      state: setUp(fevga, { 24: 5, 13: 2, 11: 2, 10: 2, 9: 2, 8: 1, 7: 1 }, { 24: 15 }),
      dice: [6, 1],
      forbidden: steps('13/7 7/6'),
    },
  },
} as const satisfies Record<'shared' | Variant, Record<string, Example | null>>;

export type Part = keyof typeof RULES;
export const PARTS = Object.keys(RULES) as Part[];

export const QUESTIONS = [
  'price',
  'account',
  'backgammon',
  'houseRules',
  'noMove',
  'dice',
  'computer',
  'connection',
  'rating',
  'offline',
  'trouble',
] as const;

interface RuleText {
  title: string;
  text: string;
  /** What the picture shows. Every rule with a picture has one. */
  picture?: string;
}

export interface RuleTexts {
  intro: string;
  arrows: string;
  sharedTitle: string;
  questionsTitle: string;
  parts: { [P in Part]: { intro: string; rules: Record<keyof (typeof RULES)[P], RuleText> } };
  questions: Record<(typeof QUESTIONS)[number], { question: string; answer: string }>;
}

/** The texts are long, so each language is a file of its own. */
const loaders: Record<Locale, () => Promise<RuleTexts>> = {
  en: async () => (await import('./rule-texts/en.ts')).en,
  el: async () => (await import('./rule-texts/el.ts')).el,
  de: async () => (await import('./rule-texts/de.ts')).de,
  es: async () => (await import('./rule-texts/es.ts')).es,
  it: async () => (await import('./rule-texts/it.ts')).it,
  ro: async () => (await import('./rule-texts/ro.ts')).ro,
  fr: async () => (await import('./rule-texts/fr.ts')).fr,
};

const loading = new Map<Locale, Promise<RuleTexts>>();

/** Gives the same promise every time, as React needs it. */
export function loadRuleTexts(locale: Locale): Promise<RuleTexts> {
  const known = loading.get(locale);
  if (known) return known;
  const texts = loaders[locale]().catch((error: unknown) => {
    // Going to the page again asks again.
    loading.delete(locale);
    throw error;
  });
  loading.set(locale, texts);
  return texts;
}
