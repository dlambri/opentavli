import { LOCALES } from '@opentavli/protocol';
import { describe, expect, it } from 'vitest';
import { loadMessages, pickLocale, type Locale, type Messages } from './i18n.ts';
import { en } from './i18n/en.ts';

describe('pickLocale', () => {
  it('uses the first supported browser language', () => {
    expect(pickLocale(['pt-PT', 'el-GR', 'en'])).toBe('el');
    expect(pickLocale(['de-AT'])).toBe('de');
    expect(pickLocale(['fr-CA'])).toBe('fr');
  });

  it('falls back to English', () => {
    expect(pickLocale(['pt', 'toString'])).toBe('en');
  });
});

/** Words that are the same as in English. Anything else that is the same was forgotten. */
const SAME: Partial<Record<Locale, readonly (keyof Messages)[]>> = {
  de: [
    'portes',
    'plakoto',
    'fevga',
    'tavli',
    'chat',
    'hash',
    'blitz',
    'match',
    'matchesPlayed',
    'matchId',
    'name',
    'lobby',
    'server',
    'offline',
    'moderation',
    'themeSand',
  ],
  es: ['portes', 'plakoto', 'fevga', 'tavli', 'chat', 'hash'],
  it: [
    'portes',
    'plakoto',
    'fevga',
    'tavli',
    'chat',
    'hash',
    'lobby',
    'server',
    'password',
    'account',
    'offline',
    'rating',
  ],
  fr: [
    'portes',
    'plakoto',
    'fevga',
    'tavli',
    'chat',
    'match',
    'position',
    'score',
    'equity',
    'long',
    'admin',
  ],
  ro: [
    'portes',
    'plakoto',
    'fevga',
    'tavli',
    'chat',
    'hash',
    'rapid',
    'server',
    'startTime',
    'roleAdmin',
    'roleModerator',
  ],
};

const translations = LOCALES.filter((locale) => locale !== 'en');

describe.each(translations)('the texts in %s', (locale) => {
  it('are all translated', async () => {
    const texts = await loadMessages(locale);
    const keys = Object.keys(en) as (keyof Messages)[];
    const same = keys.filter((key) => typeof en[key] === 'string' && texts[key] === en[key]);
    expect(same.sort()).toEqual([...(SAME[locale] ?? [])].sort());
  });

  it('say the same numbers as in English', async () => {
    const texts = await loadMessages(locale);
    const numbers = (text: string) => (text.match(/\d+/g) ?? []).sort();
    for (const key of Object.keys(en) as (keyof Messages)[]) {
      const [original, text] = [en[key], texts[key]];
      if (typeof original !== 'string' || typeof text !== 'string') continue;
      expect([key, numbers(text)]).toEqual([key, numbers(original)]);
    }
  });

  it('mention every value that the English text mentions', async () => {
    const texts = await loadMessages(locale);
    const values = [61, 62, 63];
    const mentioned = (text: unknown) => {
      if (typeof text !== 'function') throw new Error('Not a text with values');
      // Texts that choose from a list have none for these values.
      const said = String((text as (...args: number[]) => unknown)(...values));
      return values.filter((value) => said.includes(String(value)));
    };
    for (const key of Object.keys(en) as (keyof Messages)[]) {
      if (typeof en[key] !== 'function') continue;
      expect([key, mentioned(texts[key])]).toEqual([key, mentioned(en[key])]);
    }
  });
});

describe('Romanian', () => {
  it('has three forms for numbers', async () => {
    const { minutes } = await loadMessages('ro');
    expect([1, 2, 19, 20, 101, 120].map(minutes)).toEqual([
      '1 minut',
      '2 minute',
      '19 minute',
      '20 de minute',
      '101 minute',
      '120 de minute',
    ]);
  });
});
