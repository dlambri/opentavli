import {
  DEFAULT_CONFIG,
  initialState,
  result,
  type Dice,
  type GameState,
  type Turn,
  type Variant,
} from '@opentavli/rules';
import { setUp } from '../game/edit.ts';
import type { Locale } from '../i18n.ts';
import { de } from './lesson-texts/de.ts';
import { el } from './lesson-texts/el.ts';
import { en } from './lesson-texts/en.ts';
import { es } from './lesson-texts/es.ts';
import { fr } from './lesson-texts/fr.ts';
import { it } from './lesson-texts/it.ts';
import { ro } from './lesson-texts/ro.ts';

export interface StepText {
  title: string;
  text: string;
  /** Said after the right turn. */
  done?: string;
}

/** One text for every step, in the order of the steps. */
export type LessonTexts = Readonly<Record<Variant, readonly StepText[]>>;

const TEXTS: Readonly<Record<Locale, LessonTexts>> = { en, el, de, es, it, ro, fr };

/** A turn to play. The board allows only legal turns, and the goal says which of them count. */
interface Task {
  dice: Dice;
  goal: (after: GameState, steps: Turn) => boolean;
}

export interface LessonStep {
  state: GameState;
  /** Steps without a task are only for reading. */
  task?: Task;
  texts: Record<Locale, StepText>;
}

const start = (variant: Variant): GameState => initialState(variant, DEFAULT_CONFIG, 0);
const on = (after: GameState, player: 0 | 1, point: number): number =>
  after.points[player][point] ?? 0;
/** Any legal turn shows what the step explains. */
const anyTurn = (): boolean => true;

const portes = start('portes');
const PORTES: Omit<LessonStep, 'texts'>[] = [
  { state: portes },
  { state: portes, task: { dice: [3, 1], goal: (after) => on(after, 0, 5) >= 2 } },
  {
    // Black holds 18 and 19, so the 6 cannot be played first.
    state: setUp(portes, { 24: 1, 13: 5, 8: 4, 6: 5 }, { 13: 5, 8: 3, 7: 2, 6: 5 }),
    task: { dice: [6, 4], goal: (after) => on(after, 0, 14) === 1 },
  },
  {
    state: setUp(portes, { 24: 2, 13: 5, 8: 3, 6: 5 }, { 24: 2, 21: 1, 13: 5, 8: 3, 6: 4 }),
    task: { dice: [4, 2], goal: (after) => on(after, 1, 25) === 1 && on(after, 0, 4) >= 2 },
  },
  {
    state: setUp(portes, { 25: 1, 24: 1, 13: 5, 8: 3, 6: 5 }, { 24: 2, 13: 4, 8: 3, 6: 4, 4: 2 }),
    task: { dice: [4, 3], goal: anyTurn },
  },
  {
    // From 22, both dice can be played alone, but not one after the other.
    state: setUp(portes, { 22: 1, 2: 2, 1: 3 }, { 14: 2, 6: 5, 5: 4, 4: 4 }),
    task: { dice: [6, 5], goal: anyTurn },
  },
  {
    state: setUp(portes, { 6: 2, 5: 3, 4: 3, 3: 3, 2: 2, 1: 2 }, { 6: 5, 5: 5, 4: 5 }),
    task: { dice: [6, 5], goal: (after) => on(after, 0, 0) === 2 },
  },
  {
    state: setUp(portes, { 4: 2, 3: 1, 2: 2, 1: 1 }, { 6: 2, 5: 3, 3: 2 }),
    task: { dice: [6, 5], goal: anyTurn },
  },
  { state: setUp(portes, { 2: 1, 1: 1 }, { 7: 1, 6: 5, 5: 5, 4: 4 }) },
];

const plakoto = start('plakoto');
const PLAKOTO: Omit<LessonStep, 'texts'>[] = [
  { state: plakoto },
  { state: plakoto, task: { dice: [5, 3], goal: anyTurn } },
  {
    state: setUp(plakoto, { 24: 10, 18: 3, 15: 2 }, { 24: 12, 17: 2, 13: 1 }),
    task: { dice: [6, 3], goal: (after) => after.pinned[1].includes(13) && on(after, 0, 12) === 2 },
  },
  {
    // The white checker on 10 lies under a black one.
    state: setUp(plakoto, { 24: 9, 16: 3, 13: 2, 10: 1 }, { 24: 12, 18: 2, 15: 1 }, [[10], []]),
    task: { dice: [6, 3], goal: anyTurn },
  },
  {
    state: setUp(plakoto, { 6: 4, 5: 3, 4: 4, 3: 4 }, { 24: 1, 12: 5, 11: 5, 10: 4 }),
    task: { dice: [4, 2], goal: (after) => result(after)?.type === 'win' },
  },
  {
    state: setUp(plakoto, { 24: 3, 12: 6, 8: 5, 1: 1 }, { 24: 1, 16: 5, 12: 5, 7: 4 }, [[], [24]]),
  },
  {
    state: setUp(plakoto, { 5: 5, 4: 4, 3: 3, 2: 3 }, { 10: 5, 9: 5, 8: 5 }),
    task: { dice: [5, 5], goal: (after) => on(after, 0, 0) === 4 },
  },
];

const fevga = start('fevga');
const FEVGA: Omit<LessonStep, 'texts'>[] = [
  { state: fevga },
  { state: fevga, task: { dice: [6, 4], goal: anyTurn } },
  {
    // White's 12 is Black's start, so the 2 cannot be played first.
    state: setUp(fevga, { 24: 14, 14: 1 }, { 24: 14, 15: 1 }),
    task: { dice: [4, 2], goal: (after) => on(after, 0, 10) + on(after, 0, 8) === 1 },
  },
  {
    // Black's 18, 17 and 16 are White's 6, 5 and 4.
    state: setUp(fevga, { 24: 10, 11: 2, 9: 3 }, { 24: 11, 18: 1, 17: 1, 16: 2 }),
    task: { dice: [5, 3], goal: (after) => on(after, 0, 3) === 1 },
  },
  {
    state: setUp(fevga, { 24: 5, 13: 2, 11: 2, 10: 2, 9: 2, 8: 1, 7: 1 }, { 24: 11, 15: 2, 14: 2 }),
    task: {
      dice: [6, 1],
      goal: (after) => [6, 7, 8, 9, 10, 11].every((point) => on(after, 0, point) > 0),
    },
  },
  { state: setUp(fevga, { 24: 4, 23: 2, 22: 2, 21: 2, 20: 2, 9: 3 }, { 24: 9, 14: 3, 13: 3 }) },
  {
    state: setUp(fevga, { 5: 2, 4: 3, 3: 3, 2: 2 }, { 6: 5, 5: 4, 4: 4 }),
    task: { dice: [6, 3], goal: (after) => on(after, 0, 0) === 7 },
  },
];

const withTexts = (variant: Variant, steps: readonly Omit<LessonStep, 'texts'>[]): LessonStep[] =>
  steps.map((step, i) => {
    const textIn = (locale: Locale): StepText => {
      const text = TEXTS[locale][variant][i];
      if (!text) throw new Error(`Step ${i + 1} of ${variant} has no text in ${locale}`);
      return text;
    };
    return {
      ...step,
      texts: {
        en: textIn('en'),
        el: textIn('el'),
        de: textIn('de'),
        es: textIn('es'),
        it: textIn('it'),
        ro: textIn('ro'),
        fr: textIn('fr'),
      },
    };
  });

export const LESSONS: Record<Variant, readonly LessonStep[]> = {
  portes: withTexts('portes', PORTES),
  plakoto: withTexts('plakoto', PLAKOTO),
  fevga: withTexts('fevga', FEVGA),
};
