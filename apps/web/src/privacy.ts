import type { Locale } from './i18n.ts';

/** The day of the latest change to what the notice says. */
export const PRIVACY_DATE = '2026-12-31';

export const DATA = [
  'account',
  'matches',
  'computerGames',
  'ratings',
  'chat',
  'reports',
  'decisions',
  'signals',
  'push',
  'guest',
  'logs',
  'backups',
] as const;

export interface PrivacyTexts {
  /** The name, address and email of the operator follow. */
  who: string;
  storeTitle: string;
  storeIntro: string;
  howLong: string;
  data: Record<(typeof DATA)[number], { what: string; why: string; howLong: string }>;
  /** After the list. */
  store: readonly string[];
  age: (years: number) => string;
  othersTitle: string;
  othersIntro: string;
  others: Record<'Cloudflare' | 'Resend', string>;
  browserMaker: string;
  browserMakerText: string;
  browserTitle: string;
  browser: readonly string[];
  rightsTitle: string;
  rights: readonly string[];
  changesTitle: string;
  changes: string;
}

/** Each language is a file of its own. */
const loaders: Record<Locale, () => Promise<PrivacyTexts>> = {
  en: async () => (await import('./privacy-texts/en.ts')).en,
  el: async () => (await import('./privacy-texts/el.ts')).el,
  de: async () => (await import('./privacy-texts/de.ts')).de,
  es: async () => (await import('./privacy-texts/es.ts')).es,
  it: async () => (await import('./privacy-texts/it.ts')).it,
  ro: async () => (await import('./privacy-texts/ro.ts')).ro,
  fr: async () => (await import('./privacy-texts/fr.ts')).fr,
};

const loading = new Map<Locale, Promise<PrivacyTexts>>();

/** Gives the same promise every time, as React needs it. */
export function loadPrivacy(locale: Locale): Promise<PrivacyTexts> {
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
