import { LOCALES, type Locale } from '@opentavli/protocol';
import type { Variant } from '@opentavli/rules';
import { createContext, use } from 'react';
import { en, type Messages } from './i18n/en.ts';

export type { Locale } from '@opentavli/protocol';
export type { Messages, TextKey } from './i18n/en.ts';

export const localeNames: Record<Locale, string> = {
  en: 'English',
  el: 'Ελληνικά',
  de: 'Deutsch',
  es: 'Español',
  it: 'Italiano',
  ro: 'Română',
  fr: 'Français',
};

export const isLocale = (value: unknown): value is Locale =>
  LOCALES.some((known) => known === value);

/** The first supported browser language, or English. */
export const pickLocale = (languages: readonly string[]): Locale =>
  languages.map((tag) => tag.toLowerCase().split('-')[0]).find(isLocale) ?? 'en';

/** Every language but English is a file of its own, so that a visit loads only what it shows. */
const loaders: Record<Exclude<Locale, 'en'>, () => Promise<Messages>> = {
  el: async () => (await import('./i18n/el.ts')).el,
  de: async () => (await import('./i18n/de.ts')).de,
  es: async () => (await import('./i18n/es.ts')).es,
  it: async () => (await import('./i18n/it.ts')).it,
  ro: async () => (await import('./i18n/ro.ts')).ro,
  fr: async () => (await import('./i18n/fr.ts')).fr,
};

const loaded: Partial<Record<Locale, Messages>> = { en };

/** Must be done before a language is shown. */
export async function loadMessages(locale: Locale): Promise<Messages> {
  return (loaded[locale] ??= locale === 'en' ? en : await loaders[locale]());
}

/** English takes the place of a language that could not be loaded. */
export const shownLocale = (locale: Locale): Locale => (loaded[locale] ? locale : 'en');

export const variantName = (t: Messages, variant: Variant): string => t[variant];

export const LocaleContext = createContext<Locale>('en');

export const messagesIn = (locale: Locale): Messages => loaded[locale] ?? en;

export const useMessages = (): Messages => messagesIn(use(LocaleContext));
