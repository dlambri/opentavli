import type { Locale } from '../i18n.ts';

export const SECTIONS = ['oldest', 'rome', 'persia', 'europe', 'greece', 'unknown'] as const;

export interface HistoryTexts {
  intro: string;
  sections: Record<(typeof SECTIONS)[number], { title: string; text: readonly string[] }>;
  sourcesTitle: string;
  sourcesNote: string;
}

export const SOURCES = [
  [
    'The Metropolitan Museum of Art: Board Games from Ancient Egypt and the Near East',
    'https://www.metmuseum.org/en/essays/board-games-from-ancient-egypt-and-the-near-east',
  ],
  [
    'Encyclopaedia Iranica: The history of chess in Persia',
    'https://www.iranicaonline.org/articles/chess/chess-i-the-history-of-chess-in-persia/',
  ],
  [
    'Encyclopaedia Iranica: Bozorgmehr-e Boktagan',
    'https://www.iranicaonline.org/articles/bozorgmehr-e-boktagan/',
  ],
  ['Wikipedia: Tabula (game)', 'https://en.wikipedia.org/wiki/Tabula_(game)'],
  ['Wikipedia: Nard (game)', 'https://en.wikipedia.org/wiki/Nard_(game)'],
  ['Wikipedia: Backgammon', 'https://en.wikipedia.org/wiki/Backgammon'],
  ['Backgammon Galore: Tavli', 'https://bkgm.com/articles/Condos/Tavli/'],
  ['Backgammon Galore: Backgammon History', 'https://bkgm.com/articles/Bray/BackgammonHistory/'],
] as const;

/** Each language is a file of its own. */
const loaders: Record<Locale, () => Promise<HistoryTexts>> = {
  en: async () => (await import('./history-texts/en.ts')).en,
  el: async () => (await import('./history-texts/el.ts')).el,
  de: async () => (await import('./history-texts/de.ts')).de,
  es: async () => (await import('./history-texts/es.ts')).es,
  it: async () => (await import('./history-texts/it.ts')).it,
  ro: async () => (await import('./history-texts/ro.ts')).ro,
  fr: async () => (await import('./history-texts/fr.ts')).fr,
};

const loading = new Map<Locale, Promise<HistoryTexts>>();

/** Gives the same promise every time, as React needs it. */
export function loadHistory(locale: Locale): Promise<HistoryTexts> {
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
