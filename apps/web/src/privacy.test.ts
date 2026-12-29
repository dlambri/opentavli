import { LOCALES, MIN_AGE } from '@opentavli/protocol';
import { describe, expect, it } from 'vitest';
import { loadPrivacy } from './privacy.ts';

/** Every number in a text. The languages must promise the same times and ages. */
const numbers = (text: string): string[] => text.match(/\d+/g) ?? [];

describe('the privacy notice', () => {
  it.each(LOCALES)('says the same in %s as in English', async (locale) => {
    const [en, own] = await Promise.all([loadPrivacy('en'), loadPrivacy(locale)]);
    for (const [name, { howLong }] of Object.entries(en.data)) {
      expect(numbers(own.data[name as keyof typeof own.data].howLong), name).toEqual(
        numbers(howLong),
      );
    }
    for (const part of ['store', 'browser', 'rights'] as const) {
      expect(own[part].map(numbers)).toEqual(en[part].map(numbers));
    }
    expect(numbers(own.age(MIN_AGE))).toEqual(['15']);
  });
});
