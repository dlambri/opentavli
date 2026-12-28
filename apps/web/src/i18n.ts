import { createContext, use } from 'react';

const en = {
  tagline: 'Free tavli for everyone: Portes, Plakoto and Fevga.',
  language: 'Language',
  serverStatus: 'Server status',
  checking: 'Checking the server…',
  ready: 'The server is ready.',
  unavailable: 'The server is running, but its database is unavailable.',
  unreachable: 'The server cannot be reached.',
};

export type MessageKey = keyof typeof en;

const el: Record<MessageKey, string> = {
  tagline: 'Δωρεάν τάβλι για όλους: πόρτες, πλακωτό και φεύγα.',
  language: 'Γλώσσα',
  serverStatus: 'Κατάσταση διακομιστή',
  checking: 'Έλεγχος του διακομιστή…',
  ready: 'Ο διακομιστής είναι έτοιμος.',
  unavailable: 'Ο διακομιστής λειτουργεί, αλλά η βάση δεδομένων του δεν είναι διαθέσιμη.',
  unreachable: 'Δεν υπάρχει σύνδεση με τον διακομιστή.',
};

export const catalogs = { en, el };
export type Locale = keyof typeof catalogs;
export const localeNames: Record<Locale, string> = { en: 'English', el: 'Ελληνικά' };

export const isLocale = (value: unknown): value is Locale =>
  typeof value === 'string' && Object.hasOwn(catalogs, value);

/** The saved choice wins, then the first supported browser language, then English. */
export function pickLocale(saved: string | null, languages: readonly string[]): Locale {
  if (isLocale(saved)) return saved;
  return languages.map((tag) => tag.toLowerCase().split('-')[0]).find(isLocale) ?? 'en';
}

export const LocaleContext = createContext<Locale>('en');

export function useMessages(): Record<MessageKey, string> {
  return catalogs[use(LocaleContext)];
}
